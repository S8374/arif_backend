import { BaseModule } from "@/core/BaseModule";
import { validateRequest } from "@/middleware/validation";
import { attachDeviceAndUser } from "@/middleware/auth.middleware";
import { StoreServices } from "./store.service";
import { StoreController } from "./store.controller";
import {
  addToCartSchema,
  createOrderSchema,
  createQuestionSchema,
  createReviewSchema,
  productQuerySchema,
  submitInviteReviewSchema,
  trackActivitySchema,
  updateCartItemSchema,
  validateCouponSchema,
  wishlistToggleSchema,
} from "./StoreDTO";

export class StoreModule extends BaseModule {
  public name: string = "StoreModule";
  public version: string = "1.0.0";
  public basePath: string = "/store/v1";
  public dependencies?: string[] | undefined;

  protected async setupUseCases(): Promise<void> {
    const prisma = this.context.getService("prisma");
    this.registerService("StoreService", new StoreServices(prisma));
  }

  protected async setupControllers(): Promise<void> {
    const storeService = this.getService<StoreServices>("StoreService");
    this.registerController("StoreController", new StoreController(storeService));
  }

  protected async setupRoutes(): Promise<void> {
    const prisma = this.context.getService("prisma");
    const controller = this.getController<StoreController>("StoreController");

    // Public CDN-cacheable routes (must stay cookie-free)
    this.router.get(
      "/public-bootstrap",
      controller.publicBootstrap.bind(controller),
    );
    this.router.get("/site-config", controller.getSiteConfig.bind(controller));
    this.router.get("/media/:id", controller.getMediaAsset.bind(controller));
    this.router.get(
      "/review-invites/:token",
      controller.getReviewInvite.bind(controller),
    );

    this.router.use(attachDeviceAndUser(prisma));

    this.router.post(
      "/review-invites/:token/submit",
      validateRequest(submitInviteReviewSchema),
      controller.submitInviteReview.bind(controller),
    );

    this.router.get("/session", controller.sessionState.bind(controller));
    this.router.get("/bootstrap", controller.bootstrap.bind(controller));
    this.router.get(
      "/products",
      validateRequest(productQuerySchema),
      controller.listProducts.bind(controller),
    );
    this.router.get(
      "/products/:slug",
      controller.getProductDetail.bind(controller),
    );
    this.router.post(
      "/products/:id/reviews",
      validateRequest(createReviewSchema),
      controller.addReview.bind(controller),
    );
    this.router.post(
      "/products/:id/questions",
      validateRequest(createQuestionSchema),
      controller.askQuestion.bind(controller),
    );

    this.router.get("/activity", controller.getActivity.bind(controller));
    this.router.post(
      "/activity",
      validateRequest(trackActivitySchema),
      controller.trackActivity.bind(controller),
    );

    this.router.get("/cart", controller.getCart.bind(controller));
    this.router.post(
      "/cart",
      validateRequest(addToCartSchema),
      controller.addToCart.bind(controller),
    );
    this.router.patch(
      "/cart/:itemId",
      validateRequest(updateCartItemSchema),
      controller.updateCartItem.bind(controller),
    );
    this.router.delete("/cart/:itemId", controller.removeCartItem.bind(controller));
    this.router.delete("/cart", controller.clearCart.bind(controller));

    this.router.post(
      "/wishlist/toggle",
      validateRequest(wishlistToggleSchema),
      controller.toggleWishlist.bind(controller),
    );

    this.router.post(
      "/coupons/validate",
      validateRequest(validateCouponSchema),
      controller.validateCoupon.bind(controller),
    );
    this.router.post(
      "/orders",
      validateRequest(createOrderSchema),
      controller.createOrder.bind(controller),
    );
    this.router.get("/orders/my", controller.getMyOrders.bind(controller));
  }
}
