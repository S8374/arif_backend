import multer from "multer";
import { BaseModule } from "@/core/BaseModule";
import { validateRequest } from "@/middleware/validation";
import { invalidatePublicStoreCache } from "@/lib/storeCache";
import {
  attachDeviceAndUser,
  requireAdmin,
} from "@/middleware/auth.middleware";
import { AdminServices } from "./admin.service";
import { AdminController } from "./admin.controller";
import {
  answerQuestionSchema,
  createAdminReviewSchema,
  createReviewInviteSchema,
  updateCategorySchema,
  updateCouponSchema,
  updateHeroSlideSchema,
  updateMarqueeSchema,
  updateNavbarSchema,
  updateOrderStatusSchema,
  updateProductSchema,
  updateSectionSchema,
  updateSiteConfigSchema,
  updateUserByAdminSchema,
  updateUserRoleSchema,
  upsertCategorySchema,
  upsertCouponSchema,
  upsertHeroSlideSchema,
  upsertMarqueeSchema,
  upsertNavbarSchema,
  upsertProductSchema,
  upsertSectionSchema,
} from "./AdminDTO";

export class AdminModule extends BaseModule {
  public name: string = "AdminModule";
  public version: string = "1.0.0";
  public basePath: string = "/admin/v1";
  public dependencies?: string[] | undefined;

  protected async setupUseCases(): Promise<void> {
    const prisma = this.context.getService("prisma");
    this.registerService("AdminService", new AdminServices(prisma));
  }

  protected async setupControllers(): Promise<void> {
    const adminService = this.getService<AdminServices>("AdminService");
    this.registerController("AdminController", new AdminController(adminService));
  }

  protected async setupRoutes(): Promise<void> {
    const prisma = this.context.getService("prisma");
    const controller = this.getController<AdminController>("AdminController");
    const upload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: 8 * 1024 * 1024, files: 10 },
    });

    this.router.use(attachDeviceAndUser(prisma), requireAdmin);
    this.router.use((req, res, next) => {
      if (req.method !== "GET") {
        res.on("finish", () => {
          if (res.statusCode < 400) invalidatePublicStoreCache();
        });
      }
      next();
    });

    this.router.get("/overview", controller.getOverview.bind(controller));
    this.router.post(
      "/upload",
      upload.fields([
        { name: "files", maxCount: 10 },
        { name: "file", maxCount: 1 },
      ]),
      controller.uploadMedia.bind(controller),
    );

    this.router.patch(
      "/site-config",
      validateRequest(updateSiteConfigSchema),
      controller.updateSiteConfig.bind(controller),
    );

    this.router.post(
      "/navbar",
      validateRequest(upsertNavbarSchema),
      controller.createNavbar.bind(controller),
    );
    this.router.patch(
      "/navbar/:id",
      validateRequest(updateNavbarSchema),
      controller.updateNavbar.bind(controller),
    );
    this.router.delete("/navbar/:id", controller.deleteNavbar.bind(controller));

    this.router.post(
      "/marquees",
      validateRequest(upsertMarqueeSchema),
      controller.createMarquee.bind(controller),
    );
    this.router.patch(
      "/marquees/:id",
      validateRequest(updateMarqueeSchema),
      controller.updateMarquee.bind(controller),
    );
    this.router.delete(
      "/marquees/:id",
      controller.deleteMarquee.bind(controller),
    );

    this.router.post(
      "/hero-slides",
      validateRequest(upsertHeroSlideSchema),
      controller.createHeroSlide.bind(controller),
    );
    this.router.patch(
      "/hero-slides/:id",
      validateRequest(updateHeroSlideSchema),
      controller.updateHeroSlide.bind(controller),
    );
    this.router.delete(
      "/hero-slides/:id",
      controller.deleteHeroSlide.bind(controller),
    );

    this.router.post(
      "/sections",
      validateRequest(upsertSectionSchema),
      controller.createSection.bind(controller),
    );
    this.router.patch(
      "/sections/:id",
      validateRequest(updateSectionSchema),
      controller.updateSection.bind(controller),
    );
    this.router.delete(
      "/sections/:id",
      controller.deleteSection.bind(controller),
    );

    this.router.post(
      "/categories",
      validateRequest(upsertCategorySchema),
      controller.createCategory.bind(controller),
    );
    this.router.patch(
      "/categories/:id",
      validateRequest(updateCategorySchema),
      controller.updateCategory.bind(controller),
    );
    this.router.delete(
      "/categories/:id",
      controller.deleteCategory.bind(controller),
    );

    this.router.post(
      "/products",
      validateRequest(upsertProductSchema),
      controller.createProduct.bind(controller),
    );
    this.router.patch(
      "/products/:id",
      validateRequest(updateProductSchema),
      controller.updateProduct.bind(controller),
    );
    this.router.delete(
      "/products/:id",
      controller.deleteProduct.bind(controller),
    );

    this.router.patch(
      "/orders/:id/status",
      validateRequest(updateOrderStatusSchema),
      controller.updateOrderStatus.bind(controller),
    );
    this.router.delete("/orders/:id", controller.deleteOrder.bind(controller));

    this.router.post(
      "/coupons",
      validateRequest(upsertCouponSchema),
      controller.createCoupon.bind(controller),
    );
    this.router.patch(
      "/coupons/:id",
      validateRequest(updateCouponSchema),
      controller.updateCoupon.bind(controller),
    );
    this.router.delete("/coupons/:id", controller.deleteCoupon.bind(controller));

    this.router.patch(
      "/users/:id/role",
      validateRequest(updateUserRoleSchema),
      controller.updateUserRole.bind(controller),
    );
    this.router.patch(
      "/users/:id",
      validateRequest(updateUserByAdminSchema),
      controller.updateUserByAdmin.bind(controller),
    );

    this.router.patch(
      "/questions/:id",
      validateRequest(answerQuestionSchema),
      controller.answerQuestion.bind(controller),
    );
    this.router.delete(
      "/questions/:id",
      controller.deleteQuestion.bind(controller),
    );

    this.router.post(
      "/products/:id/reviews",
      validateRequest(createAdminReviewSchema),
      controller.createProductReview.bind(controller),
    );
    this.router.delete(
      "/reviews/:id",
      controller.deleteProductReview.bind(controller),
    );

    this.router.post(
      "/review-invites",
      validateRequest(createReviewInviteSchema),
      controller.createReviewInvite.bind(controller),
    );
    this.router.patch(
      "/review-invites/:id/revoke",
      controller.revokeReviewInvite.bind(controller),
    );
    this.router.delete(
      "/review-invites/:id",
      controller.deleteReviewInvite.bind(controller),
    );
  }
}
