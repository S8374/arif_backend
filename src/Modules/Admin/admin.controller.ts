import { Request, Response } from "express";
import { BaseController } from "@/core/BaseController";
import { BadRequestError } from "@/core/errors/AppError";
import { HTTPStatusCode } from "@/types/HTTPStatusCode";
import { AdminServices } from "./admin.service";

const ALLOWED_IMAGE_MIME = /^image\/(png|jpeg|jpg|webp|gif|avif|x-icon|vnd\.microsoft\.icon|svg\+xml)$/i;

export class AdminController extends BaseController {
  constructor(private readonly adminService: AdminServices) {
    super();
  }

  public async getOverview(req: Request, res: Response) {
    const data = await this.adminService.getOverview();
    return this.sendResponse(
      req,
      res,
      "অ্যাডমিন ড্যাশবোর্ড লোড হয়েছে",
      HTTPStatusCode.OK,
      data,
    );
  }

  public async updateSiteConfig(req: Request, res: Response) {
    const updated = await this.adminService.updateSiteConfig(req.validatedBody);
    return this.sendResponse(
      req,
      res,
      "সাইট সেটিংস ও ডেলিভারি চার্জ আপডেট হয়েছে",
      HTTPStatusCode.OK,
      updated,
    );
  }

  public async createNavbar(req: Request, res: Response) {
    const item = await this.adminService.createNavbarItem(req.validatedBody);
    return this.sendCreatedResponse(req, res, item, "নেভবার আইটেম যুক্ত হয়েছে");
  }

  public async updateNavbar(req: Request, res: Response) {
    const item = await this.adminService.updateNavbarItem(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "নেভবার আপডেট হয়েছে",
      HTTPStatusCode.OK,
      item,
    );
  }

  public async deleteNavbar(req: Request, res: Response) {
    const result = await this.adminService.deleteNavbarItem(
      String(req.params.id),
    );
    return this.sendResponse(
      req,
      res,
      "নেভবার আইটেম মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createMarquee(req: Request, res: Response) {
    const item = await this.adminService.createMarquee(req.validatedBody);
    return this.sendCreatedResponse(req, res, item, "মার্কি ঘোষণা যুক্ত হয়েছে");
  }

  public async updateMarquee(req: Request, res: Response) {
    const item = await this.adminService.updateMarquee(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "মার্কি আপডেট হয়েছে",
      HTTPStatusCode.OK,
      item,
    );
  }

  public async deleteMarquee(req: Request, res: Response) {
    const result = await this.adminService.deleteMarquee(String(req.params.id));
    return this.sendResponse(
      req,
      res,
      "মার্কি মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createHeroSlide(req: Request, res: Response) {
    const slide = await this.adminService.createHeroSlide(req.validatedBody);
    return this.sendCreatedResponse(req, res, slide, "স্লাইডার যুক্ত হয়েছে");
  }

  public async updateHeroSlide(req: Request, res: Response) {
    const slide = await this.adminService.updateHeroSlide(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "স্লাইডার আপডেট হয়েছে",
      HTTPStatusCode.OK,
      slide,
    );
  }

  public async deleteHeroSlide(req: Request, res: Response) {
    const result = await this.adminService.deleteHeroSlide(
      String(req.params.id),
    );
    return this.sendResponse(
      req,
      res,
      "স্লাইডার মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createSection(req: Request, res: Response) {
    const section = await this.adminService.createSection(req.validatedBody);
    return this.sendCreatedResponse(req, res, section, "নতুন সেকশন যুক্ত হয়েছে");
  }

  public async updateSection(req: Request, res: Response) {
    const section = await this.adminService.updateSection(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "সেকশন আপডেট হয়েছে",
      HTTPStatusCode.OK,
      section,
    );
  }

  public async deleteSection(req: Request, res: Response) {
    const result = await this.adminService.deleteSection(String(req.params.id));
    return this.sendResponse(
      req,
      res,
      "সেকশন মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createCategory(req: Request, res: Response) {
    const category = await this.adminService.createCategory(req.validatedBody);
    return this.sendCreatedResponse(
      req,
      res,
      category,
      "নতুন ক্যাটাগরি তৈরি হয়েছে",
    );
  }

  public async updateCategory(req: Request, res: Response) {
    const category = await this.adminService.updateCategory(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "ক্যাটাগরি আপডেট হয়েছে",
      HTTPStatusCode.OK,
      category,
    );
  }

  public async deleteCategory(req: Request, res: Response) {
    const result = await this.adminService.deleteCategory(
      String(req.params.id),
    );
    return this.sendResponse(
      req,
      res,
      "ক্যাটাগরি মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createProduct(req: Request, res: Response) {
    const product = await this.adminService.createProduct(req.validatedBody);
    return this.sendCreatedResponse(req, res, product, "নতুন প্রোডাক্ট যুক্ত হয়েছে");
  }

  public async updateProduct(req: Request, res: Response) {
    const product = await this.adminService.updateProduct(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "প্রোডাক্ট আপডেট হয়েছে",
      HTTPStatusCode.OK,
      product,
    );
  }

  public async deleteProduct(req: Request, res: Response) {
    const result = await this.adminService.deleteProduct(String(req.params.id));
    return this.sendResponse(
      req,
      res,
      result.archived ? result.message : "প্রোডাক্ট মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async updateOrderStatus(req: Request, res: Response) {
    const order = await this.adminService.updateOrderStatus(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "অর্ডার স্ট্যাটাস আপডেট হয়েছে",
      HTTPStatusCode.OK,
      order,
    );
  }

  public async deleteOrder(req: Request, res: Response) {
    const result = await this.adminService.deleteOrder(String(req.params.id));
    return this.sendResponse(
      req,
      res,
      "অর্ডার মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createCoupon(req: Request, res: Response) {
    const coupon = await this.adminService.createCoupon(req.validatedBody);
    return this.sendCreatedResponse(req, res, coupon, "কুপন তৈরি হয়েছে");
  }

  public async updateCoupon(req: Request, res: Response) {
    const coupon = await this.adminService.updateCoupon(
      String(req.params.id),
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "কুপন আপডেট হয়েছে",
      HTTPStatusCode.OK,
      coupon,
    );
  }

  public async deleteCoupon(req: Request, res: Response) {
    const result = await this.adminService.deleteCoupon(String(req.params.id));
    return this.sendResponse(
      req,
      res,
      "কুপন মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async updateUserRole(req: Request, res: Response) {
    const updated = await this.adminService.updateUserRoleOrStatus(
      String(req.params.id),
      req.currentUser!.id,
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "ইউজার তথ্য আপডেট হয়েছে",
      HTTPStatusCode.OK,
      updated,
    );
  }

  public async updateUserByAdmin(req: Request, res: Response) {
    const updated = await this.adminService.updateUserByAdmin(
      String(req.params.id),
      req.currentUser!.id,
      req.validatedBody,
    );
    return this.sendResponse(
      req,
      res,
      "ইউজার প্রোফাইল ও পাসওয়ার্ড আপডেট হয়েছে",
      HTTPStatusCode.OK,
      updated,
    );
  }

  public async answerQuestion(req: Request, res: Response) {
    const q = await this.adminService.answerQuestion(
      String(req.params.id),
      req.validatedBody.answer,
    );
    return this.sendResponse(
      req,
      res,
      "প্রশ্নের উত্তর যুক্ত হয়েছে",
      HTTPStatusCode.OK,
      q,
    );
  }

  public async deleteQuestion(req: Request, res: Response) {
    const result = await this.adminService.deleteQuestion(
      String(req.params.id),
    );
    return this.sendResponse(
      req,
      res,
      "প্রশ্ন মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async createProductReview(req: Request, res: Response) {
    const review = await this.adminService.createProductReview(
      String(req.params.id),
      req.validatedBody,
      req.currentUser?.id,
    );
    return this.sendCreatedResponse(
      req,
      res,
      review,
      "প্রোডাক্ট রিভিউ যুক্ত হয়েছে",
    );
  }

  public async deleteProductReview(req: Request, res: Response) {
    const result = await this.adminService.deleteProductReview(
      String(req.params.id),
    );
    return this.sendResponse(
      req,
      res,
      "রিভিউ মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }

  public async uploadMedia(req: Request, res: Response) {
    const filesMap = req.files as
      | Record<string, Express.Multer.File[]>
      | Express.Multer.File[]
      | undefined;

    const uploadedFiles: Express.Multer.File[] = Array.isArray(filesMap)
      ? filesMap
      : [
          ...(filesMap?.files || []),
          ...(filesMap?.file || []),
        ];

    const prepared: Array<{ filename?: string; mimeType: string; data: Buffer }> =
      [];

    for (const f of uploadedFiles) {
      if (!ALLOWED_IMAGE_MIME.test(f.mimetype)) {
        throw new BadRequestError("শুধুমাত্র ইমেজ ফাইল (PNG, JPG, WebP, SVG) আপলোড করা যাবে");
      }
      prepared.push({
        filename: f.originalname,
        mimeType: f.mimetype,
        data: f.buffer,
      });
    }

    if (prepared.length === 0 && typeof req.body?.dataUrl === "string") {
      const m = req.body.dataUrl
        .trim()
        .match(/^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i);
      if (!m || !ALLOWED_IMAGE_MIME.test(m[1])) {
        throw new BadRequestError("সঠিক ইমেজ ফরম্যাট প্রদান করুন");
      }
      prepared.push({
        filename:
          typeof req.body.filename === "string" ? req.body.filename : "upload",
        mimeType: m[1],
        data: Buffer.from(m[2].replace(/\s+/g, ""), "base64"),
      });
    }

    const uploaded = await this.adminService.uploadMediaAssets(prepared);
    return this.sendCreatedResponse(
      req,
      res,
      { files: uploaded, url: uploaded[0]?.url || "" },
      "ইমেজ সফলভাবে আপলোড হয়েছে",
    );
  }

  public async createReviewInvite(req: Request, res: Response) {
    const invite = await this.adminService.createReviewInvite(req.validatedBody);
    return this.sendCreatedResponse(
      req,
      res,
      invite,
      "কাস্টমারের জন্য এক্সপায়ারিং রিভিউ লিংক তৈরি হয়েছে",
    );
  }

  public async revokeReviewInvite(req: Request, res: Response) {
    const updated = await this.adminService.revokeReviewInvite(
      String(req.params.id),
    );
    return this.sendResponse(
      req,
      res,
      updated.isRevoked ? "রিভিউ লিংকটি নিষ্ক্রিয় করা হয়েছে" : "রিভিউ লিংকটি পুনরায় সক্রিয় হয়েছে",
      HTTPStatusCode.OK,
      updated,
    );
  }

  public async deleteReviewInvite(req: Request, res: Response) {
    const result = await this.adminService.deleteReviewInvite(
      String(req.params.id),
    );
    return this.sendResponse(
      req,
      res,
      "রিভিউ লিংকটি মুছে ফেলা হয়েছে",
      HTTPStatusCode.OK,
      result,
    );
  }
}
