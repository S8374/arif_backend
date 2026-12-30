import { BaseModule } from "@/core/BaseModule";
import { validateRequest } from "@/middleware/validation";
import {
  attachDeviceAndUser,
  requireAuth,
} from "@/middleware/auth.middleware";
import { AuthServices } from "./auth.service";
import { AuthController } from "./auth.controller";
import {
  loginSchema,
  registerSchema,
  updateAccountSecuritySchema,
  updateProfileSchema,
} from "./AuthDTO";

export class AuthModule extends BaseModule {
  public name: string = "AuthModule";
  public version: string = "2.0.0";
  public basePath: string = "/auth/v1";
  public dependencies?: string[] | undefined;

  protected async setupUseCases(): Promise<void> {
    const prisma = this.context.getService("prisma");
    this.registerService("AuthService", new AuthServices(prisma));
  }

  protected async setupControllers(): Promise<void> {
    const authService = this.getService<AuthServices>("AuthService");
    this.registerController("AuthController", new AuthController(authService));
  }

  protected async setupRoutes(): Promise<void> {
    const prisma = this.context.getService("prisma");
    const controller = this.getController<AuthController>("AuthController");

    this.router.use(attachDeviceAndUser(prisma));

    this.router.post(
      "/register",
      validateRequest(registerSchema),
      controller.register.bind(controller),
    );
    this.router.post(
      "/login",
      validateRequest(loginSchema),
      controller.login.bind(controller),
    );
    this.router.get("/me", controller.me.bind(controller));
    this.router.patch(
      "/profile",
      requireAuth,
      validateRequest(updateProfileSchema),
      controller.updateProfile.bind(controller),
    );
    this.router.patch(
      "/account-security",
      requireAuth,
      validateRequest(updateAccountSecuritySchema),
      controller.updateAccountSecurity.bind(controller),
    );
    this.router.post("/logout", controller.logout.bind(controller));
  }
}
