import { z } from "zod";

const optTrimmedString = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .nullish()
    .transform((v) => (v === null ? "" : v));

export const updateSiteConfigSchema = {
  body: z.object({
    brandName: z.string().trim().min(1, "Brand Name দিন").max(120).optional(),
    brandSubtitle: optTrimmedString(160),
    siteTitle: optTrimmedString(180),
    logoUrl: z
      .string()
      .trim()
      .max(2000000)
      .nullish()
      .transform((v) => (!v ? undefined : v)),
    faviconUrl: z
      .string()
      .trim()
      .max(2000000)
      .nullish()
      .transform((v) => (v === null ? "" : v)),
    primaryColor: z
      .string()
      .trim()
      .min(4)
      .max(30)
      .nullish()
      .transform((v) => (!v ? undefined : v)),
    accentColor: z
      .string()
      .trim()
      .min(4)
      .max(30)
      .nullish()
      .transform((v) => (!v ? undefined : v)),
    categoryBandColor: z
      .string()
      .trim()
      .min(4)
      .max(30)
      .nullish()
      .transform((v) => (!v ? undefined : v)),
    categoryBandTitle: optTrimmedString(120),
    showMarquee: z.boolean().optional(),
    deliveryFeeInsideDhaka: z.coerce.number().int().min(0).max(50000).optional(),
    deliveryFeeOutsideDhaka: z.coerce.number().int().min(0).max(50000).optional(),
    freeDeliveryThreshold: z.coerce.number().int().min(0).max(1000000).optional(),
    isFreeDeliveryAll: z.boolean().optional(),
    hotline: optTrimmedString(80),
    whatsappNumber: optTrimmedString(80),
    messengerUrl: optTrimmedString(400),
    email: optTrimmedString(160),
    address: optTrimmedString(300),
    facebookUrl: optTrimmedString(400),
    instagramUrl: optTrimmedString(400),
    youtubeUrl: optTrimmedString(400),
    footerAbout: optTrimmedString(1000),
    footerCopyright: optTrimmedString(300),
    footerSubtext: optTrimmedString(300),
    paymentMethods: z
      .array(z.string().trim().min(1).max(50))
      .nullish()
      .transform((v) => (v === null ? undefined : v)),
    trustFeatures: z
      .array(
        z.object({
          icon: z
            .string()
            .trim()
            .max(40)
            .nullish()
            .transform((v) => v || "shield"),
          title: z
            .string()
            .trim()
            .max(120)
            .nullish()
            .transform((v) => v || ""),
          subtitle: z
            .string()
            .trim()
            .max(200)
            .nullish()
            .transform((v) => v || ""),
        }),
      )
      .nullish()
      .transform((v) => (v === null ? undefined : v)),
  }),
};

export const upsertNavbarSchema = {
  body: z.object({
    label: z.string().trim().min(1).max(120),
    href: z.string().trim().min(1).max(400),
    sortOrder: z.number().int().min(0).default(0),
    isVisible: z.boolean().default(true),
    isHighlighted: z.boolean().default(false),
    parentId: z.string().uuid().nullable().optional(),
  }),
};

export const updateNavbarSchema = {
  body: upsertNavbarSchema.body.partial(),
};

export const upsertMarqueeSchema = {
  body: z.object({
    text: z.string().trim().min(1).max(400),
    sortOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  }),
};

export const updateMarqueeSchema = {
  body: upsertMarqueeSchema.body.partial(),
};

export const upsertHeroSlideSchema = {
  body: z.object({
    layoutMode: z.enum(["split_text", "image_only"]).default("split_text"),
    title: z.string().trim().max(200).default(""),
    subtitle: z.string().trim().max(200).default(""),
    description: z.string().trim().max(600).default(""),
    badge: z.string().trim().max(100).nullable().optional(),
    discountHighlight: z.string().trim().max(80).nullable().optional(),
    durationBadge: z.string().trim().max(120).nullable().optional(),
    buttonText: z.string().trim().max(80).default("Shop Collection"),
    buttonLink: z.string().trim().min(1).max(300).default("/#new-arrivals"),
    bgGradient: z
      .string()
      .trim()
      .max(200)
      .default("from-[#f8f5ef] via-[#ffffff] to-[#eef5f2]"),
    imageUrl: z.string().trim().min(1).max(2000000),
    showcaseImages: z.array(z.string().trim().max(2000000)).default([]),
    imagePosition: z.string().trim().max(60).default("object-top"),
    sortOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  }),
};

export const updateHeroSlideSchema = {
  body: upsertHeroSlideSchema.body.partial(),
};

export const upsertSectionSchema = {
  body: z.object({
    key: z.string().trim().min(1).max(80).optional(),
    title: z.string().trim().min(1).max(160),
    subtitle: z.string().trim().max(300).nullable().optional(),
    filterCategorySlug: z.string().trim().max(120).nullable().optional(),
    filterType: z
      .enum(["all", "isNew", "isTopSelling", "isFeatured", "category"])
      .default("all"),
    initialLimit: z.number().int().min(1).max(40).default(8),
    sortOrder: z.number().int().min(0).default(0),
    isVisible: z.boolean().default(true),
  }),
};

export const updateSectionSchema = {
  body: upsertSectionSchema.body.partial(),
};

export const upsertCategorySchema = {
  body: z.object({
    name: z.string().trim().min(1).max(120),
    slug: z.string().trim().max(140).optional(),
    image: z.string().trim().min(1).max(2000000),
    sortOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
    showInStrip: z.boolean().default(true),
  }),
};

export const updateCategorySchema = {
  body: upsertCategorySchema.body.partial(),
};

export const upsertProductSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(220),
    slug: z.string().trim().max(220).nullable().optional(),
    categoryId: z.string().uuid(),
    subcategory: z.string().trim().max(120).nullable().optional(),
    price: z.number().int().min(1),
    priceMax: z.number().int().min(0).nullable().optional(),
    originalPrice: z.number().int().min(0).nullable().optional(),
    discountPercentage: z.number().int().min(0).max(99).nullable().optional(),
    image: z.string().trim().min(1).max(2000000),
    images: z.array(z.string().trim().max(2000000)).default([]),
    isNew: z.boolean().default(false),
    isFeatured: z.boolean().default(false),
    isTopSelling: z.boolean().default(false),
    inStock: z.boolean().default(true),
    stockCount: z.number().int().min(0).default(25),
    sku: z.string().trim().max(80).nullable().optional(),
    fabric: z.string().trim().max(160).nullable().optional(),
    shortHeadline: z.string().trim().max(300).nullable().optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    bengaliHighlights: z.array(z.string().trim().max(300)).default([]),
    sizes: z.array(z.string().trim().max(40)).default(["৫০", "৫২", "৫৪", "৫৬"]),
    sizeLabel: z.string().trim().max(80).default("লং সাইজ"),
    sizeChart: z
      .object({
        title: z.string().trim().max(160).optional().default(""),
        headers: z.array(z.string().trim().max(80)).max(12).default([]),
        rows: z
          .array(z.array(z.string().trim().max(160)).max(12))
          .max(40)
          .default([]),
        note: z.string().trim().max(400).optional().default(""),
      })
      .nullable()
      .optional(),
    packageOptions: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(120),
          price: z.number().int().min(1),
        }),
      )
      .nullable()
      .optional(),
    colors: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(80),
          hex: z.string().trim().min(3).max(20).default("#023F2F"),
          inStock: z.boolean().optional().default(true),
        }),
      )
      .nullable()
      .optional(),
    tags: z.array(z.string().trim().max(80)).default([]),
    specifications: z.record(z.string(), z.string()).nullable().optional(),
    viewerCount: z.number().int().min(0).max(99999).default(36),
    isActive: z.boolean().default(true),
  }),
};

export const updateProductSchema = {
  body: upsertProductSchema.body.partial(),
};

export const updateOrderStatusSchema = {
  body: z.object({
    status: z.enum([
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ]),
    courierName: z.string().trim().max(120).nullable().optional(),
  }),
};

export const upsertCouponSchema = {
  body: z.object({
    code: z.string().trim().min(2).max(40),
    discountPercent: z.number().int().min(1).max(90),
    minOrderAmount: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  }),
};

export const updateCouponSchema = {
  body: upsertCouponSchema.body.partial(),
};

export const updateUserRoleSchema = {
  body: z.object({
    role: z.enum(["admin", "user"]).optional(),
    status: z
      .enum(["active", "inactive", "suspended", "pending_verification"])
      .optional(),
  }),
};

export const updateUserByAdminSchema = {
  body: z.object({
    displayName: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().email("সঠিক ইমেইল দিন").optional(),
    phone: z.string().trim().min(8).max(30).nullable().optional(),
    address: z.string().trim().max(400).nullable().optional(),
    role: z.enum(["admin", "user"]).optional(),
    status: z
      .enum(["active", "inactive", "suspended", "pending_verification"])
      .optional(),
    newPassword: z
      .string()
      .min(6, "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে")
      .max(100)
      .optional(),
  }),
};

export const answerQuestionSchema = {
  body: z.object({
    answer: z.string().trim().min(1).max(1000),
  }),
};

export const createAdminReviewSchema = {
  body: z.object({
    userName: z.string().trim().min(1, "রিভিউদাতার নাম লিখুন").max(120),
    rating: z.coerce.number().int().min(1).max(5).default(5),
    comment: z.string().trim().min(2, "রিভিউয়ের মন্তব্য লিখুন").max(2000),
    verified: z.boolean().optional().default(true),
  }),
};

export const createReviewInviteSchema = {
  body: z.object({
    productId: z.string().uuid("সঠিক প্রোডাক্ট নির্বাচন করুন"),
    customerName: z.string().trim().max(120).nullable().optional(),
    customerPhone: z.string().trim().max(30).nullable().optional(),
    note: z.string().trim().max(250).nullable().optional(),
    expiresInHours: z.coerce.number().min(0.5).max(8760).default(24),
    maxUses: z.coerce.number().int().min(1).max(100).default(1),
  }),
};
