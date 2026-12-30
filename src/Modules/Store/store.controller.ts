import { Request, Response } from "express";
import { BaseController } from "@/core/BaseController";
import { setAuthCookie, signAuthToken } from "@/middleware/auth.middleware";
import { HTTPStatusCode } from "@/types/HTTPStatusCode";
import { StoreServices } from "./store.service";
import {
  AddToCartDTO,
  CreateOrderDTO,
  CreateQuestionDTO,
  CreateReviewDTO,
  SubmitInviteReviewDTO,
  TrackActivityDTO,
  UpdateCartItemDTO,
  ValidateCouponDTO,
} from "./StoreDTO";

export class StoreController extends BaseController {
  constructor(private readonly storeService: StoreServices) {
    super();
  }

  private actor(req: Request) {
    return {
      deviceId: req.deviceId,
      userId: req.currentUser?.id,
    };
  }

  public async publicBootstrap(req: Request, res: Response) {
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300",
    );
    const data = await this.storeService.getPublicBootstrap();
    return this.sendResponse(
      req,
      res,
      "পাবলিক স্টোর তথ্য লোড হয়েছে",
      HTTPStatusCode.OK,
      data,
    );
  }

  public async sessionState(req: Request, res: Response) {
    res.setHeader("Cache-Control", "private, no-store");
    if (req.currentUser) {
      // Sliding 365-day renewal so active users stay logged in cleanly across reloads
      setAuthCookie(
        res,
        signAuthToken({
          id: req.currentUser.id,
          email: req.currentUser.email,
          role: req.currentUser.role,
        }),
      );
    }
    const data = await this.storeService.getSessionState(
      this.actor(req),
      Boolean(req.isFreshGuest),
    );
    return this.sendResponse(
      req,
      res,
      "সেশন তথ্য লোড হয়েছে",
      HTTPStatusCode.OK,
      data,
    );
  }

  public async bootstrap(req: Request, res: Response) {
    res.setHeader("Cache-Control", "private, no-store");
    const data = await this.storeService.getBootstrap(
      this.actor(req),
      Boolean(req.isFreshGuest),
    );
    return this.sendResponse(
      req,
      res,
      "স্টোর তথ্য সফলভাবে লোড হয়েছে",
      HTTPStatusCode.OK,
      data,
    );
  }

  public async getSiteConfig(req: Request, res: Response) {
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300",
    );
    const config = await this.storeService.getSiteConfigOrDefault();
    return this.sendResponse(
      req,
      res,
      "সাইট কনফিগারেশন লোড হয়েছে",
      HTTPStatusCode.OK,
      config,
    );
  }

  public async getMediaAsset(req: Request, res: Response) {
    const asset = await this.storeService.getMediaAssetById(
      String(req.params.id || ""),
    );
    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader(
      "Cache-Control",
      "public, max-age=31536000, s-maxage=31536000, immutable",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(HTTPStatusCode.OK).send(Buffer.from(asset.data));
  }

  public async listProducts(req: Request, res: Response) {
    const q = (req.validatedQuery || req.query) as Record<string, string>;
    const products = await this.storeService.listProducts(
      q as any,
      this.actor(req),
    );
    return this.sendResponse(
      req,
      res,
      "প্রোডাক্ট তালিকা লোড হয়েছে",
      HTTPStatusCode.OK,
      products,
    );
  }

  public async getProductDetail(req: Request, res: Response) {
    const slug = String(req.params.slug || "");
    const trackView = req.query.trackView !== "false";
    if (!trackView) {
      res.setHeader(
        "Cache-Control",
        "public, s-maxage=60, stale-while-revalidate=300",
      );
    }
    const data = await this.storeService.getProductDetail(
      slug,
      this.actor(req),
      trackView,
    );
    return this.sendResponse(
      req,
      res,
      "প্রোডাক্টের বিস্তারিত তথ্য লোড হয়েছে",
      HTTPStatusCode.OK,
      data,
    );
  }

  public async getActivity(req: Request, res: Response) {
    const activities = await this.storeService.getActivities(
      this.actor(req),
      50,
    );
    return this.sendResponse(
      req,
      res,
      "অ্যাক্টিভিটি লগ লোড হয়েছে",
      HTTPStatusCode.OK,
      activities,
    );
  }

  public async trackActivity(req: Request, res: Response) {
    const body = req.validatedBody as TrackActivityDTO;
    const entry = await this.storeService.recordActivity(
      body,
      this.actor(req),
    );
    return this.sendCreatedResponse(req, res, entry, "Activity recorded");
  }

  public async getCart(req: Request, res: Response) {
    const cart = await this.storeService.getCart(this.actor(req));
    return this.sendResponse(req, res, "কার্ট লোড হয়েছে", HTTPStatusCode.OK, cart);
  }

  public async addToCart(req: Request, res: Response) {
    const body = req.validatedBody as AddToCartDTO;
    const cart = await this.storeService.addToCart(body, this.actor(req));
    return this.sendCreatedResponse(req, res, cart, "প্রোডাক্ট কার্টে যোগ হয়েছে");
  }

  public async updateCartItem(req: Request, res: Response) {
    const body = req.validatedBody as UpdateCartItemDTO;
    const cart = await this.storeService.updateCartItem(
      String(req.params.itemId),
      body,
      this.actor(req),
    );
    return this.sendResponse(
      req,
      res,
      "কার্ট আপডেট হয়েছে",
      HTTPStatusCode.OK,
      cart,
    );
  }

  public async removeCartItem(req: Request, res: Response) {
    const cart = await this.storeService.removeCartItem(
      String(req.params.itemId),
      this.actor(req),
    );
    return this.sendResponse(
      req,
      res,
      "কার্ট থেকে আইটেম সরানো হয়েছে",
      HTTPStatusCode.OK,
      cart,
    );
  }

  public async clearCart(req: Request, res: Response) {
    const cart = await this.storeService.clearCart(this.actor(req));
    return this.sendResponse(
      req,
      res,
      "কার্ট খালি করা হয়েছে",
      HTTPStatusCode.OK,
      cart,
    );
  }

  public async toggleWishlist(req: Request, res: Response) {
    const { productId } = req.validatedBody as { productId: string };
    const result = await this.storeService.toggleWishlist(
      productId,
      this.actor(req),
    );
    return this.sendResponse(
      req,
      res,
      result.wishlisted
        ? "উইশলিস্টে সংরক্ষিত হয়েছে"
        : "উইশলিস্ট থেকে সরানো হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async getReviewInvite(req: Request, res: Response) {
    res.setHeader("Cache-Control", "no-store");
    const data = await this.storeService.getReviewInviteInfo(
      String(req.params.token || ""),
    );
    return this.sendResponse(
      req,
      res,
      data.valid ? "রিভিউ লিংক যাচাই হয়েছে" : data.message,
      HTTPStatusCode.OK,
      data,
    );
  }

  public async submitInviteReview(req: Request, res: Response) {
    const body = req.validatedBody as SubmitInviteReviewDTO;
    const review = await this.storeService.submitReviewByInviteToken(
      String(req.params.token || ""),
      body,
      this.actor(req),
    );
    return this.sendCreatedResponse(
      req,
      res,
      review,
      "ধন্যবাদ! আপনার ভেরিফায়েড রিভিউ যুক্ত হয়েছে",
    );
  }

  public async addReview(req: Request, res: Response) {
    const body = req.validatedBody as CreateReviewDTO;
    const review = await this.storeService.addReview(
      String(req.params.id),
      body,
      this.actor(req),
    );
    return this.sendCreatedResponse(req, res, review, "আপনার রিভিউ যুক্ত হয়েছে");
  }

  public async askQuestion(req: Request, res: Response) {
    const body = req.validatedBody as CreateQuestionDTO;
    const question = await this.storeService.askQuestion(
      String(req.params.id),
      body,
      this.actor(req),
    );
    return this.sendCreatedResponse(
      req,
      res,
      question,
      "আপনার প্রশ্নটি পাঠানো হয়েছে",
    );
  }

  public async validateCoupon(req: Request, res: Response) {
    const body = req.validatedBody as ValidateCouponDTO;
    const result = await this.storeService.validateCoupon(body);
    return this.sendResponse(
      req,
      res,
      "কুপন সফলভাবে প্রয়োগ হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createOrder(req: Request, res: Response) {
    const body = req.validatedBody as CreateOrderDTO;
    const result = await this.storeService.createOrder(body, this.actor(req));
    return this.sendCreatedResponse(
      req,
      res,
      result,
      "অর্ডার সফলভাবে সম্পন্ন হয়েছে",
    );
  }

  public async getMyOrders(req: Request, res: Response) {
    const orders = await this.storeService.getMyOrders(this.actor(req));
    return this.sendResponse(
      req,
      res,
      "অর্ডার তালিকা লোড হয়েছে",
      HTTPStatusCode.OK,
      orders,
    );
  }
}
