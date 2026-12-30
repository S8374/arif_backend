import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { PrismaClient } from "@/prisma/generated/client";
import config from "@/core/config";
import {
  AuthenticationError,
  AuthorizationError,
} from "@/core/errors/AppError";
import { RequestUser } from "@/types/express";

export const DEVICE_COOKIE_NAME = "smri_device_id";
export const TOKEN_COOKIE_NAME = "smri_token";

export interface JwtUserPayload {
  id: string;
  email: string;
  role: "admin" | "user";
}

export function getCookieOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: Boolean(config.server.isProduction),
    path: "/",
    maxAge: maxAgeMs,
  };
}

export const AUTH_COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export function signAuthToken(payload: JwtUserPayload): string {
  const secret = config.security.jwt.secret || "smri-atelier-dev-secret";
  return jwt.sign(payload, secret, {
    expiresIn: (config.security.jwt.expiresIn || "365d") as jwt.SignOptions["expiresIn"],
    issuer: config.security.jwt.issuer || "smri-atelier",
  });
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(TOKEN_COOKIE_NAME, token, getCookieOptions(AUTH_COOKIE_MAX_AGE_MS));
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(TOKEN_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(config.server.isProduction),
    path: "/",
  });
}

function resolveIncomingDeviceId(req: Request): string | null {
  const cookieVal = req.cookies?.[DEVICE_COOKIE_NAME];
  const headerVal = req.headers["x-device-id"];
  const candidate =
    typeof cookieVal === "string"
      ? cookieVal
      : typeof headerVal === "string"
        ? headerVal
        : null;
  if (candidate && /^[a-zA-Z0-9_-]{10,120}$/.test(candidate)) {
    return candidate;
  }
  return null;
}

function extractJwtToken(req: Request): string | null {
  const cookieToken = req.cookies?.[TOKEN_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.length > 10) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function attachDeviceAndUser(prisma: PrismaClient) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const hadDeviceCookie = Boolean(req.cookies?.[DEVICE_COOKIE_NAME]);
      const incomingDeviceId = resolveIncomingDeviceId(req);
      if (!req.deviceId) {
        let deviceId = incomingDeviceId;
        if (!deviceId) {
          deviceId = crypto.randomUUID();
          res.cookie(
            DEVICE_COOKIE_NAME,
            deviceId,
            getCookieOptions(365 * 24 * 60 * 60 * 1000),
          );
        } else if (!hadDeviceCookie) {
          res.cookie(
            DEVICE_COOKIE_NAME,
            deviceId,
            getCookieOptions(365 * 24 * 60 * 60 * 1000),
          );
        }
        req.deviceId = deviceId;
      }

      if (!req.currentUser) {
        const token = extractJwtToken(req);
        if (token) {
          try {
            const secret =
              config.security.jwt.secret || "smri-atelier-dev-secret";
            const decoded = jwt.verify(token, secret) as JwtUserPayload;
            if (decoded?.id) {
              const user = await prisma.user.findUnique({
                where: { id: decoded.id },
                select: {
                  id: true,
                  email: true,
                  role: true,
                  firstName: true,
                  lastName: true,
                  phone: true,
                  status: true,
                  isDeleted: true,
                },
              });
              if (user && !user.isDeleted && user.status === "active") {
                req.currentUser = {
                  id: user.id,
                  email: user.email,
                  role: user.role as RequestUser["role"],
                  firstName: user.firstName,
                  lastName: user.lastName,
                  phone: user.phone,
                };
              }
            }
          } catch {
            // Invalid or expired token: treat caller as guest bound to deviceId
          }
        }
      }

      req.isFreshGuest = !hadDeviceCookie && !incomingDeviceId && !req.currentUser;

      const userAgent =
        typeof req.headers["user-agent"] === "string"
          ? req.headers["user-agent"].slice(0, 300)
          : null;
      const ipAddress =
        (typeof req.headers["x-forwarded-for"] === "string"
          ? req.headers["x-forwarded-for"].split(",")[0].trim()
          : req.ip) || null;

      const syncSession = async () => {
        try {
          await prisma.deviceSession.upsert({
            where: { deviceId: req.deviceId },
            update: {
              lastActiveAt: new Date(),
              ...(userAgent ? { userAgent } : {}),
              ...(ipAddress ? { ipAddress } : {}),
              ...(req.currentUser ? { userId: req.currentUser.id } : {}),
            },
            create: {
              deviceId: req.deviceId,
              userId: req.currentUser?.id ?? null,
              userAgent,
              ipAddress,
            },
          });
        } catch {
          await prisma.deviceSession
            .updateMany({
              where: { deviceId: req.deviceId },
              data: {
                lastActiveAt: new Date(),
                ...(req.currentUser ? { userId: req.currentUser.id } : {}),
              },
            })
            .catch(() => undefined);
        }
      };

      // Non-blocking heartbeat/upsert so first-byte latency is never delayed by session logging
      void syncSession();

      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  if (!req.currentUser) {
    return next(
      new AuthenticationError(
        "অনুগ্রহ করে আপনার অ্যাকাউন্টে সাইন ইন করুন (Authentication required)",
      ),
    );
  }
  return next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  if (!req.currentUser) {
    return next(
      new AuthenticationError("অনুগ্রহ করে অ্যাডমিন অ্যাকাউন্টে সাইন ইন করুন"),
    );
  }
  if (req.currentUser.role !== "admin") {
    return next(
      new AuthorizationError("শুধুমাত্র অ্যাডমিন এই অংশটি পরিচালনা করতে পারবেন"),
    );
  }
  return next();
}
