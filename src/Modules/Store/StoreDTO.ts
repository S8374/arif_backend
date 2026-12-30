import { z } from "zod";

export const productQuerySchema = {
  query: z.object({
    category: z.string().trim().optional(),
    search: z.string().trim().optional(),
    isNew: z.string().optional(),
    isTopSelling: z.string().optional(),
    isFeatured: z.string().optional(),
    inStock: z.string().optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    size: z.string().trim().optional(),
    sort: z
      .enum([
        "smart",
        "best_selling",
        "newest",
        "price_asc",
        "price_desc",
        "rating",
      ])
      .optional(),
    trackSearch: z.string().optional(),
  }),
};

export const addToCartSchema = {
  body: z.object({
    productId: z.string().uuid("সঠিক প্রোডাক্ট আইডি দিন"),
    quantity: z.number().int().min(1).max(50).default(1),
    selectedSize: z.string().trim().min(1).max(40).default("৫২"),
    selectedColor: z.string().trim().max(40).optional(),
    selectedOption: z.string().trim().min(1).max(80).default("শুধু বোরকা"),
  }),
};

export const updateCartItemSchema = {
  body: z.object({
    quantity: z.number().int().min(0).max(50).optional(),
    selectedSize: z.string().trim().min(1).max(40).optional(),
    selectedOption: z.string().trim().min(1).max(80).optional(),
    selectedColor: z.string().trim().max(40).optional(),
  }),
};

export const wishlistToggleSchema = {
  body: z.object({
    productId: z.string().uuid("সঠিক প্রোডাক্ট আইডি দিন"),
  }),
};

export const trackActivitySchema = {
  body: z.object({
    actionType: z.enum([
      "VIEW_PRODUCT",
      "ADD_TO_CART",
      "REMOVE_FROM_CART",
      "WISHLIST_ADD",
      "WISHLIST_REMOVE",
      "SEARCH",
      "ORDER_PLACED",
      "LOGIN",
      "REGISTER",
    ]),
    productId: z.string().uuid().optional(),
    title: z.string().trim().min(1).max(220),
    metadata: z.record(z.string(), z.any()).optional(),
  }),
};

export const createReviewSchema = {
  body: z.object({
    reviewToken: z
      .string()
      .trim()
      .min(8, "রিভিউ দেওয়ার জন্য অ্যাডমিনের দেওয়া বৈধ লিংক প্রয়োজন")
      .max(160),
    userName: z.string().trim().min(1).max(80).optional(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(2, "অনুগ্রহ করে আপনার মতামত লিখুন").max(1000),
  }),
};

export const submitInviteReviewSchema = {
  body: z.object({
    userName: z.string().trim().min(1, "আপনার নাম লিখুন").max(80),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(2, "অনুগ্রহ করে আপনার মতামত লিখুন").max(1000),
  }),
};

export const createQuestionSchema = {
  body: z.object({
    question: z.string().trim().min(3, "অনুগ্রহ করে প্রশ্ন লিখুন").max(500),
  }),
};

export const validateCouponSchema = {
  body: z.object({
    code: z.string().trim().min(1).max(40),
    subtotal: z.number().int().min(0),
  }),
};

export const createOrderSchema = {
  body: z.object({
    customerName: z.string().trim().min(2, "পূর্ণ নাম দিন").max(120),
    customerPhone: z.string().trim().min(8, "সঠিক মোবাইল নম্বর দিন").max(30),
    customerAddress: z.string().trim().min(5, "বিস্তারিত ঠিকানা দিন").max(500),
    deliveryZone: z.enum(["dhaka", "outside"]).default("dhaka"),
    orderNote: z.string().trim().max(400).optional(),
    couponCode: z.string().trim().max(40).optional(),
    paymentMethod: z.string().trim().min(1).max(40).default("cod"),
    transactionId: z.string().trim().max(100).optional(),
    directItems: z
      .array(
        z.object({
          productId: z.string().uuid(),
          quantity: z.number().int().min(1).max(50).default(1),
          selectedSize: z.string().trim().max(40).optional(),
          selectedColor: z.string().trim().max(40).optional(),
          selectedOption: z.string().trim().max(80).optional(),
        }),
      )
      .optional(),
  }),
};

export type AddToCartDTO = z.infer<typeof addToCartSchema.body>;
export type UpdateCartItemDTO = z.infer<typeof updateCartItemSchema.body>;
export type TrackActivityDTO = z.infer<typeof trackActivitySchema.body>;
export type CreateReviewDTO = z.infer<typeof createReviewSchema.body>;
export type SubmitInviteReviewDTO = z.infer<typeof submitInviteReviewSchema.body>;
export type CreateQuestionDTO = z.infer<typeof createQuestionSchema.body>;
export type ValidateCouponDTO = z.infer<typeof validateCouponSchema.body>;
export type CreateOrderDTO = z.infer<typeof createOrderSchema.body>;
