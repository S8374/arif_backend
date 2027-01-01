import { Request, Response } from "express";
import { BaseController } from "@/core/BaseController";
import { HTTPStatusCode } from "@/types/HTTPStatusCode";
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from "@/middleware/auth.middleware";
import { AuthServices } from "./auth.service";
import {
  LoginDTO,
  RegisterDTO,
  UpdateAccountSecurityDTO,
  UpdateProfileDTO,
} from "./AuthDTO";

export class AuthController extends BaseController {
  constructor(private readonly authService: AuthServices) {
    super();
  }

  public async register(req: Request, res: Response) {
    const body = req.validatedBody as RegisterDTO;
    const data = await this.authService.register(body, req.deviceId);
    setAuthCookie(res, data.token);
    return this.sendCreatedResponse(
      req,
      res,
      data,
      "অ্যাকাউন্ট সফলভাবে তৈরি এবং পূর্বের অ্যাক্টিভিটি যুক্ত হয়েছে",
    );
  }

  public async login(req: Request, res: Response) {
    const body = req.validatedBody as LoginDTO;
    const data = await this.authService.login(body, req.deviceId);
    setAuthCookie(res, data.token);
    return this.sendResponse(
      req,
      res,
      HTTPStatusCode.OK === 200
        ? "সফলভাবে সাইন ইন সম্পন্ন হয়েছে"
        : undefined,
      HTTPStatusCode.OK,
      data,
    );
  }

  public async me(req: Request, res: Response) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    if (req.currentUser) {
      // Sliding 365-day renewal on active authenticated reloads
      const refreshedToken = signAuthToken({
        id: req.currentUser.id,
        email: req.currentUser.email,
        role: req.currentUser.role,
      });
      setAuthCookie(res, refreshedToken);
    }

    const isLite = req.query.lite === "1" || req.query.lite === "true";
    if (isLite) {
      const u = req.currentUser;
      const fullName = u
        ? `${u.firstName || ""} ${u.lastName || ""}`.trim() ||
          (u.email?.includes("@phone.") ? u.phone || "Customer" : u.email)
        : "";
      return this.sendResponse(
        req,
        res,
        "সেশন তথ্য লোড হয়েছে",
        HTTPStatusCode.OK,
        {
          authenticated: Boolean(u),
          user: u
            ? {
                id: u.id,
                email: u.email,
                role: u.role,
                firstName: u.firstName,
                lastName: u.lastName,
                displayName: fullName,
                name: fullName,
                phone: u.phone ?? null,
              }
            : null,
          deviceId: req.deviceId,
          recentActivities: [],
        },
      );
    }

    const data = await this.authService.getMe(
      req.currentUser?.id,
      req.deviceId,
    );
    return this.sendResponse(
      req,
      res,
      "সেশন তথ্য লোড হয়েছে",
      HTTPStatusCode.OK,
      data,
    );
  }

  public async updateProfile(req: Request, res: Response) {
    const body = req.validatedBody as UpdateProfileDTO;
    const updatedUser = await this.authService.updateProfile(
      req.currentUser!.id,
      body,
    );
    return this.sendResponse(
      req,
      res,
      "প্রোফাইল সফলভাবে আপডেট হয়েছে",
      HTTPStatusCode.OK,
      updatedUser,
    );
  }

  public async updateAccountSecurity(req: Request, res: Response) {
    const body = req.validatedBody as UpdateAccountSecurityDTO;
    const data = await this.authService.updateAccountSecurity(
      req.currentUser!.id,
      body,
    );
    setAuthCookie(res, data.token);
    return this.sendResponse(
      req,
      res,
      "অ্যাকাউন্ট তথ্য ও নিরাপত্তা সেটিংস আপডেট হয়েছে",
      HTTPStatusCode.OK,
      data.user,
    );
  }

  public async logout(req: Request, res: Response) {
    clearAuthCookie(res);
    return this.sendResponse(
      req,
      res,
      "সফলভাবে সাইন আউট হয়েছে",
      HTTPStatusCode.OK,
      { loggedOut: true, deviceId: req.deviceId },
    );
  }
}
