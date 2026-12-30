// src/middleware/globalMiddlewares.ts
import express, { Express, Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
import compression from "compression";
import { config } from "@/core/config";
import { requestLogger } from "./requestLogger";
import { requestId } from "./requestId";
import { TimeoutError, RateLimitError } from "@/core/errors/AppError";
import timeout from "connect-timeout";

export function setupGlobalMiddlewares(app: Express) {
  app.set("trust proxy", 1);
  app.use(requestId());
  app.use(
    helmet({
      contentSecurityPolicy: config.server.isProduction,
      crossOriginEmbedderPolicy: config.server.isProduction,
    }),
  );

  app.use(
    cors({
      origin: config.security.cors.allowedOrigins
        .split(",")
        .map((url) => url.trim()),
      credentials: true,
      optionsSuccessStatus: 200,
    }),
  );

  app.use(cookieParser());
  app.use(compression());
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(requestLogger());

  // Timeout middleware
  const timeoutMs = config.server.requestTimeout || 30000;
  app.use(timeout(`${timeoutMs}ms`));

  app.use((req: Request, res: Response, next: NextFunction) => {
    const controller = new AbortController();
    req.abortSignal = controller.signal;

    // Trigger AbortSignal if connect-timeout fires
    req.on("timeout", () => {
      controller.abort("Request Timeout");
    });

    // Trigger AbortSignal if the user closes their browser tab early
    res.on("close", () => {
      if (!res.writableFinished && !req.timedout) {
        controller.abort("Client Disconnected");
      }
    });

    next();
  });

  // Rate Limiting
  if (config.server.isProduction) {
    app.use(
      rateLimit({
        windowMs: config.security.rateLimit.windowMs,
        max: Math.max(config.security.rateLimit.max, 600),
        handler: (_: Request, __: Response, next: NextFunction) => {
          next(new RateLimitError("Too many requests"));
        },
        skip: (req) =>
          req.path === "/health" ||
          req.path === "/auth/v1/me" ||
          req.path === "/store/v1/session" ||
          req.path === "/store/v1/public-bootstrap" ||
          req.path === "/store/v1/site-config" ||
          req.path === "/store/v1/activity" ||
          req.path.startsWith("/store/v1/media/"),
      }),
    );
  }
}
