import {
  ActivityAction,
  Prisma,
  PrismaClient,
} from "@/prisma/generated/client";
import {
  AuthorizationError,
  BadRequestError,
  NotFoundError,
} from "@/core/errors/AppError";
import {
  getOrLoadPublicStoreCache,
  invalidatePublicStoreCache,
} from "@/lib/storeCache";
import { scoreProductSearch } from "@/lib/searchMatcher";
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

interface ActorContext {
  deviceId: string;
  userId?: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class StoreServices {
  constructor(private readonly prisma: PrismaClient) {}

  private ownershipWhere(actor: ActorContext) {
    return actor.userId
      ? { userId: actor.userId }
      : { deviceId: actor.deviceId, userId: null };
  }

  private resolveUnitPrice(
    product: { price: number; packageOptions: Prisma.JsonValue | null },
    selectedOption?: string,
  ): number {
    if (selectedOption && Array.isArray(product.packageOptions)) {
      const matched = (
        product.packageOptions as Array<{ label?: string; price?: number }>
      ).find((opt) => opt.label === selectedOption && typeof opt.price === "number");
      if (matched && typeof matched.price === "number") {
        return matched.price;
      }
    }
    return product.price;
  }

  private compareProductsByEngagement(
    a: {
      reviewsCount?: number | null;
      rating?: number | null;
      viewerCount?: number | null;
      isTopSelling?: boolean | null;
      isFeatured?: boolean | null;
      createdAt?: Date | string | null;
    },
    b: {
      reviewsCount?: number | null;
      rating?: number | null;
      viewerCount?: number | null;
      isTopSelling?: boolean | null;
      isFeatured?: boolean | null;
      createdAt?: Date | string | null;
    },
  ): number {
    const revDiff = (b.reviewsCount || 0) - (a.reviewsCount || 0);
    if (revDiff !== 0) return revDiff;

    if ((a.reviewsCount || 0) > 0 || (b.reviewsCount || 0) > 0) {
      const ratingDiff = (b.rating || 0) - (a.rating || 0);
      if (Math.abs(ratingDiff) > 0.01) return ratingDiff;
    }

    const viewDiff = (b.viewerCount || 0) - (a.viewerCount || 0);
    if (viewDiff !== 0) return viewDiff;

    const badgeDiff =
      Number(Boolean(b.isTopSelling || b.isFeatured)) -
      Number(Boolean(a.isTopSelling || a.isFeatured));
    if (badgeDiff !== 0) return badgeDiff;

    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeB - timeA;
  }

  private serializeProduct(p: any) {
    const rawReviews = Array.isArray(p.reviews) ? p.reviews : null;
    const computedCount =
      rawReviews !== null
        ? rawReviews.length
        : typeof p._count?.reviews === "number"
          ? p._count.reviews
          : typeof p.reviewsCount === "number"
            ? p.reviewsCount
            : 0;
    const computedRating =
      rawReviews && rawReviews.length > 0
        ? Number(
            (
              rawReviews.reduce(
                (acc: number, r: { rating?: number }) => acc + Number(r.rating || 5),
                0,
              ) / rawReviews.length
            ).toFixed(1),
          )
        : computedCount > 0 && typeof p.rating === "number"
          ? Number(p.rating.toFixed(1))
          : 0;

    const keepFullReviews =
      rawReviews !== null &&
      (rawReviews.length === 0 || "comment" in rawReviews[0]);

    const { reviews: _omitReviews, _count: _omitCount, ...rest } = p;
    void _omitReviews;
    void _omitCount;

    return {
      ...rest,
      ...(keepFullReviews ? { reviews: rawReviews } : {}),
      reviewsCount: computedCount,
      rating: computedRating,
      category: p.category?.name || p.categoryName || "",
      categorySlug: p.category?.slug || p.categorySlug || "",
    };
  }

  public async getSiteConfigOrDefault() {
    const storeData = await this.getPublicBootstrap();
    return storeData.siteConfig;
  }

  private async fetchSiteConfigFromDb() {
    let siteConfig = await this.prisma.siteConfig.findUnique({
      where: { id: "default" },
    });
    if (!siteConfig) {
      siteConfig = await this.prisma.siteConfig.create({
        data: { id: "default" },
      });
    }
    return siteConfig;
  }

  public async getMediaAssetById(id: string) {
    if (!UUID_REGEX.test(id)) {
      throw new NotFoundError("Media asset");
    }
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id },
      select: { mimeType: true, data: true, size: true },
    });
    if (!asset) {
      throw new NotFoundError("Media asset");
    }
    return asset;
  }

  public async getCart(actor: ActorContext) {
    const items = await this.prisma.cartItem.findMany({
      where: this.ownershipWhere(actor),
      orderBy: { createdAt: "asc" },
      include: {
        product: {
          include: {
            category: { select: { name: true, slug: true } },
          },
        },
      },
    });
    return items.map((item) => ({
      ...item,
      product: this.serializeProduct(item.product),
    }));
  }

  public async getWishlist(actor: ActorContext) {
    const items = await this.prisma.wishlistItem.findMany({
      where: this.ownershipWhere(actor),
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: {
            category: { select: { name: true, slug: true } },
          },
        },
      },
    });
    return items.map((item) => ({
      ...item,
      product: this.serializeProduct(item.product),
    }));
  }

  public async getActivities(actor: ActorContext, limit = 30) {
    return this.prisma.userActivity.findMany({
      where: actor.userId
        ? { OR: [{ userId: actor.userId }, { deviceId: actor.deviceId }] }
        : { deviceId: actor.deviceId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        product: {
          select: {
            id: true,
            slug: true,
            name: true,
            image: true,
            price: true,
            originalPrice: true,
          },
        },
      },
    });
  }

  public async getMyOrders(actor: ActorContext) {
    return this.prisma.order.findMany({
      where: actor.userId
        ? { OR: [{ userId: actor.userId }, { deviceId: actor.deviceId }] }
        : { deviceId: actor.deviceId },
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
      },
    });
  }

  public async getPublicBootstrap() {
    return getOrLoadPublicStoreCache(async () => {
      const [
        siteConfig,
        navbarItems,
        marquees,
        heroSlides,
        categories,
        sections,
        products,
      ] = await Promise.all([
        this.fetchSiteConfigFromDb(),
        this.prisma.navbarItem.findMany({
          where: { parentId: null, isVisible: true },
          orderBy: { sortOrder: "asc" },
          include: {
            children: {
              where: { isVisible: true },
              orderBy: { sortOrder: "asc" },
            },
          },
        }),
        this.prisma.marqueeItem.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        }),
        this.prisma.heroSlide.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        }),
        this.prisma.category.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: {
            _count: { select: { products: true } },
          },
        }),
        this.prisma.homeSection.findMany({
          where: { isVisible: true },
          orderBy: { sortOrder: "asc" },
        }),
        this.prisma.product.findMany({
          where: { isActive: true },
          orderBy: { createdAt: "desc" },
          include: {
            category: { select: { id: true, name: true, slug: true } },
            reviews: { select: { rating: true } },
          },
        }),
      ]);

      const serializedProducts = products
        .map((p) => this.serializeProduct(p))
        .sort((a, b) => this.compareProductsByEngagement(a, b));

      return {
        siteConfig,
        navbarItems,
        marquees,
        heroSlides,
        categories,
        sections,
        products: serializedProducts,
      };
    });
  }

  public async getSessionState(actor: ActorContext, isFreshGuest = false) {
    if (isFreshGuest && !actor.userId) {
      return {
        cart: [],
        wishlist: [],
        orders: [],
        activities: [],
        user: null,
        deviceId: actor.deviceId,
      };
    }

    const [cart, wishlist, orders, activities, user] = await Promise.all([
      this.getCart(actor),
      this.getWishlist(actor),
      this.getMyOrders(actor),
      this.getActivities(actor, 30),
      actor.userId
        ? this.prisma.user.findUnique({
            where: { id: actor.userId },
            select: {
              id: true,
              email: true,
              phone: true,
              firstName: true,
              lastName: true,
              displayName: true,
              address: true,
              role: true,
              status: true,
              bio: true,
              avatarUrl: true,
              lastLoginAt: true,
              createdAt: true,
            },
          })
        : Promise.resolve(null),
    ]);

    const formattedUser = user
      ? {
          ...user,
          email: user.email.endsWith("@phone.smri-atelier.local")
            ? ""
            : user.email,
          name:
            user.displayName ||
            [user.firstName, user.lastName].filter(Boolean).join(" "),
        }
      : null;

    return {
      cart,
      wishlist,
      orders,
      activities,
      user: formattedUser,
      deviceId: actor.deviceId,
    };
  }

  public async getBootstrap(actor: ActorContext, isFreshGuest = false) {
    const [publicStore, sessionState] = await Promise.all([
      this.getPublicBootstrap(),
      this.getSessionState(actor, isFreshGuest),
    ]);

    return {
      ...publicStore,
      ...sessionState,
    };
  }

  public async listProducts(
    query: {
      category?: string;
      search?: string;
      isNew?: string;
      isTopSelling?: string;
      isFeatured?: string;
      inStock?: string;
      minPrice?: number;
      maxPrice?: number;
      size?: string;
      sort?:
        | "smart"
        | "best_selling"
        | "newest"
        | "price_asc"
        | "price_desc"
        | "rating";
      trackSearch?: string;
    },
    actor: ActorContext,
  ) {
    const where: Prisma.ProductWhereInput = { isActive: true };

    if (query.category && query.category !== "all") {
      where.category = {
        OR: [
          { slug: query.category },
          { name: { equals: query.category, mode: "insensitive" } },
        ],
      };
    }
    if (query.isNew === "true") where.isNew = true;
    if (query.isTopSelling === "true") where.isTopSelling = true;
    if (query.isFeatured === "true") where.isFeatured = true;
    if (query.inStock === "true") where.inStock = true;
    if (query.size) {
      where.sizes = { has: query.size };
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.price = {
        ...(query.minPrice !== undefined ? { gte: Number(query.minPrice) } : {}),
        ...(query.maxPrice !== undefined ? { lte: Number(query.maxPrice) } : {}),
      };
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      query.sort === "price_asc"
        ? [{ price: "asc" }]
        : query.sort === "price_desc"
          ? [{ price: "desc" }]
          : query.sort === "newest"
            ? [{ createdAt: "desc" }]
            : query.sort === "rating"
              ? [{ reviewsCount: "desc" }, { rating: "desc" }, { viewerCount: "desc" }]
              : [
                  { reviewsCount: "desc" },
                  { rating: "desc" },
                  { viewerCount: "desc" },
                  { isTopSelling: "desc" },
                  { isFeatured: "desc" },
                  { createdAt: "desc" },
                ];

    let items = await this.prisma.product.findMany({
      where,
      orderBy,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        reviews: { select: { rating: true } },
      },
    });

    // Authentic multi-word, prefix & typo-tolerant scoring across all product fields
    const searchScores = new Map<string, number>();
    if (query.search && query.search.trim()) {
      const scored = items
        .map((p) => {
          const colorsText = Array.isArray(p.colors)
            ? JSON.stringify(p.colors)
            : "";
          const packageText = p.packageOptions
            ? JSON.stringify(p.packageOptions)
            : "";
          const s = scoreProductSearch(
            {
              name: p.name,
              slug: p.slug,
              sku: p.sku,
              category: p.category?.name || "",
              categorySlug: p.category?.slug || "",
              subcategory: p.subcategory,
              fabric: p.fabric,
              shortHeadline: p.shortHeadline,
              description: p.description,
              tags: p.tags || [],
              bengaliHighlights: p.bengaliHighlights || [],
              sizes: p.sizes || [],
              colorsText,
              packageText,
            },
            query.search,
          );
          return { p, s };
        })
        .filter((entry) => entry.s > 0);

      for (const entry of scored) {
        searchScores.set(entry.p.id, entry.s);
      }

      if (!query.sort || query.sort === "smart" || query.sort === "best_selling") {
        items = scored
          .sort(
            (a, b) =>
              b.s - a.s ||
              this.compareProductsByEngagement(
                this.serializeProduct(a.p),
                this.serializeProduct(b.p),
              ),
          )
          .map((entry) => entry.p);
      } else {
        items = scored.map((entry) => entry.p);
      }
    }

    // Server-side personalized "smart" ranking from Postgres activities & wishlist
    if (query.sort === "smart" || (!query.sort && actor)) {
      const ownerWhere = actor.userId
        ? { userId: actor.userId }
        : { deviceId: actor.deviceId };
      const [recentActs, wishlistRows] = await Promise.all([
        this.prisma.userActivity.findMany({
          where: ownerWhere,
          orderBy: { createdAt: "desc" },
          take: 25,
          select: {
            actionType: true,
            productId: true,
            title: true,
            metadata: true,
          },
        }),
        this.prisma.wishlistItem.findMany({
          where: ownerWhere,
          select: { productId: true },
        }),
      ]);

      if (query.sort === "smart" && (recentActs.length > 0 || wishlistRows.length > 0)) {
        const wishedSet = new Set(wishlistRows.map((w) => w.productId));
        const interactedProductIds = new Set(
          recentActs.map((a) => a.productId).filter(Boolean) as string[],
        );
        const searchTerms = recentActs
          .filter((a) => a.actionType === "SEARCH")
          .map((a) => {
            const meta = a.metadata as Record<string, unknown> | null;
            return typeof meta?.query === "string"
              ? meta.query.toLowerCase()
              : "";
          })
          .filter(Boolean);

        items = [...items].sort((a, b) => {
          const serA = this.serializeProduct(a);
          const serB = this.serializeProduct(b);
          const score = (p: typeof serA) => {
            const realRevCount = p.reviewsCount || 0;
            const realRating = realRevCount > 0 ? p.rating || 0 : 0;
            let s =
              (searchScores.get(p.id) || 0) * 1.5 +
              realRevCount * 16 +
              realRating * 2.5 +
              Math.min(18, Math.round((p.viewerCount || 0) * 0.25)) +
              (p.isTopSelling ? 8 : 0) +
              (p.isFeatured ? 5 : 0);
            if (wishedSet.has(p.id)) s += 20;
            if (interactedProductIds.has(p.id)) s += 15;
            const hay = `${p.name} ${p.fabric || ""} ${p.category || ""}`.toLowerCase();
            if (searchTerms.some((t) => hay.includes(t))) s += 24;
            if (!p.inStock) s -= 25;
            return s;
          };
          return (
            score(serB) - score(serA) ||
            this.compareProductsByEngagement(serA, serB)
          );
        });
      }
    }

    if (query.search && query.trackSearch === "true") {
      await this.prisma.userActivity
        .create({
          data: {
            deviceId: actor.deviceId,
            userId: actor.userId ?? null,
            actionType: "SEARCH",
            title: `সার্চ করেছেন: "${query.search}"`,
            metadata: { query: query.search, resultCount: items.length },
          },
        })
        .catch(() => undefined);
    }

    const serialized = items.map((p) => this.serializeProduct(p));
    if (
      !query.search?.trim() &&
      (!query.sort || query.sort === "best_selling" || query.sort === "rating" || query.sort === "smart")
    ) {
      if (query.sort !== "smart") {
        serialized.sort((a, b) => this.compareProductsByEngagement(a, b));
      }
    }
    return serialized;
  }

  public async getProductDetail(
    slugOrId: string,
    actor: ActorContext,
    trackView = true,
  ) {
    const isUuid = UUID_REGEX.test(slugOrId);
    const [product, publicStore] = await Promise.all([
      this.prisma.product.findFirst({
        where: {
          isActive: true,
          OR: [{ slug: slugOrId }, ...(isUuid ? [{ id: slugOrId }] : [])],
        },
        include: {
          category: true,
          reviews: { orderBy: { createdAt: "desc" } },
          questions: { orderBy: { createdAt: "desc" } },
        },
      }),
      this.getPublicBootstrap(),
    ]);

    if (!product) {
      throw new NotFoundError("Product");
    }

    // Track view asynchronously so response never waits for activity deduplication
    if (trackView && actor.deviceId) {
      const threeMinAgo = new Date(Date.now() - 3 * 60 * 1000);
      void this.prisma.userActivity
        .findFirst({
          where: {
            actionType: "VIEW_PRODUCT",
            productId: product.id,
            createdAt: { gte: threeMinAgo },
            ...(actor.userId
              ? { userId: actor.userId }
              : { deviceId: actor.deviceId }),
          },
          select: { id: true },
        })
        .then((recentView) => {
          if (recentView) return;
          return Promise.all([
            this.prisma.userActivity.create({
              data: {
                deviceId: actor.deviceId,
                userId: actor.userId ?? null,
                actionType: "VIEW_PRODUCT",
                productId: product.id,
                title: `প্রোডাক্ট দেখেছেন: ${product.name}`,
                metadata: { slug: product.slug, price: product.price },
              },
            }),
            this.prisma.product.update({
              where: { id: product.id },
              data: { viewerCount: { increment: 1 } },
            }),
          ]);
        })
        .catch(() => undefined);
    }

    const cachedProducts = publicStore.products || [];
    const relatedProducts = cachedProducts
      .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
      .slice(0, 4);
    const topSellingProducts = cachedProducts
      .filter((p) => p.isTopSelling)
      .slice(0, 24);

    return {
      product: this.serializeProduct(product),
      relatedProducts,
      topSellingProducts,
    };
  }

  public async recordActivity(data: TrackActivityDTO, actor: ActorContext) {
    return this.prisma.userActivity.create({
      data: {
        deviceId: actor.deviceId,
        userId: actor.userId ?? null,
        actionType: data.actionType as ActivityAction,
        productId: data.productId ?? null,
        title: data.title,
        metadata: (data.metadata || {}) as Prisma.InputJsonValue,
      },
    });
  }

  public async addToCart(data: AddToCartDTO, actor: ActorContext) {
    const product = await this.prisma.product.findUnique({
      where: { id: data.productId },
    });
    if (!product || !product.isActive) {
      throw new NotFoundError("Product");
    }

    const unitPrice = this.resolveUnitPrice(product, data.selectedOption);
    const existing = await this.prisma.cartItem.findFirst({
      where: {
        ...this.ownershipWhere(actor),
        productId: product.id,
        selectedSize: data.selectedSize,
        selectedOption: data.selectedOption,
        selectedColor: data.selectedColor ?? null,
      },
    });

    if (existing) {
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: {
          quantity: existing.quantity + data.quantity,
          unitPrice,
        },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          deviceId: actor.deviceId,
          userId: actor.userId ?? null,
          productId: product.id,
          quantity: data.quantity,
          selectedSize: data.selectedSize,
          selectedColor: data.selectedColor ?? null,
          selectedOption: data.selectedOption,
          unitPrice,
        },
      });
    }

    const [, cart] = await Promise.all([
      this.prisma.userActivity
        .create({
          data: {
            deviceId: actor.deviceId,
            userId: actor.userId ?? null,
            actionType: "ADD_TO_CART",
            productId: product.id,
            title: `কার্টে যোগ করেছেন: ${product.name}`,
            metadata: {
              quantity: data.quantity,
              selectedSize: data.selectedSize,
              selectedOption: data.selectedOption,
            },
          },
        })
        .catch(() => undefined),
      this.getCart(actor),
    ]);

    return cart;
  }

  public async updateCartItem(
    itemId: string,
    data: UpdateCartItemDTO,
    actor: ActorContext,
  ) {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, ...this.ownershipWhere(actor) },
      include: { product: true },
    });
    if (!item) {
      return this.getCart(actor);
    }

    if (data.quantity !== undefined && data.quantity <= 0) {
      await this.prisma.cartItem
        .deleteMany({ where: { id: item.id, ...this.ownershipWhere(actor) } })
        .catch(() => undefined);
    } else {
      const nextOption = data.selectedOption ?? item.selectedOption;
      const nextPrice = this.resolveUnitPrice(item.product, nextOption);
      await this.prisma.cartItem.update({
        where: { id: item.id },
        data: {
          ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
          ...(data.selectedSize !== undefined
            ? { selectedSize: data.selectedSize }
            : {}),
          ...(data.selectedColor !== undefined
            ? { selectedColor: data.selectedColor }
            : {}),
          ...(data.selectedOption !== undefined
            ? { selectedOption: data.selectedOption }
            : {}),
          unitPrice: nextPrice,
        },
      });
    }

    return this.getCart(actor);
  }

  public async removeCartItem(itemId: string, actor: ActorContext) {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, ...this.ownershipWhere(actor) },
      include: { product: { select: { id: true, name: true } } },
    });
    if (!item) {
      return this.getCart(actor);
    }

    await this.prisma.cartItem
      .deleteMany({ where: { id: item.id, ...this.ownershipWhere(actor) } })
      .catch(() => undefined);

    const [, cart] = await Promise.all([
      this.prisma.userActivity
        .create({
          data: {
            deviceId: actor.deviceId,
            userId: actor.userId ?? null,
            actionType: "REMOVE_FROM_CART",
            productId: item.productId,
            title: `কার্ট থেকে সরিয়েছেন: ${item.product.name}`,
          },
        })
        .catch(() => undefined),
      this.getCart(actor),
    ]);

    return cart;
  }

  public async clearCart(actor: ActorContext) {
    await this.prisma.cartItem.deleteMany({
      where: this.ownershipWhere(actor),
    });
    return [];
  }

  public async toggleWishlist(productId: string, actor: ActorContext) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product || !product.isActive) {
      throw new NotFoundError("Product");
    }

    const existing = await this.prisma.wishlistItem.findFirst({
      where: { ...this.ownershipWhere(actor), productId },
    });

    let wishlisted = false;
    if (existing) {
      await this.prisma.wishlistItem
        .deleteMany({ where: { id: existing.id, ...this.ownershipWhere(actor) } })
        .catch(() => undefined);
    } else {
      await this.prisma.wishlistItem.create({
        data: {
          deviceId: actor.deviceId,
          userId: actor.userId ?? null,
          productId: product.id,
        },
      });
      wishlisted = true;
    }

    const [, wishlist] = await Promise.all([
      this.prisma.userActivity
        .create({
          data: {
            deviceId: actor.deviceId,
            userId: actor.userId ?? null,
            actionType: wishlisted ? "WISHLIST_ADD" : "WISHLIST_REMOVE",
            productId: product.id,
            title: wishlisted
              ? `উইশলিস্টে যোগ করেছেন: ${product.name}`
              : `উইশলিস্ট থেকে সরিয়েছেন: ${product.name}`,
          },
        })
        .catch(() => undefined),
      this.getWishlist(actor),
    ]);

    return { wishlisted, wishlist };
  }

  public async getReviewInviteInfo(token: string) {
    const cleanToken = token.trim();
    const invite = await this.prisma.reviewInvite.findUnique({
      where: { token: cleanToken },
      include: {
        product: {
          include: { category: { select: { name: true, slug: true } } },
        },
      },
    });

    if (!invite) {
      return {
        valid: false,
        reason: "invalid",
        message: "দুঃখিত, এই রিভিউ লিংকটি সঠিক নয় বা মুছে ফেলা হয়েছে।",
      };
    }

    if (invite.isRevoked) {
      return {
        valid: false,
        reason: "revoked",
        message: "এই রিভিউ লিংকটি অ্যাডমিন কর্তৃক বাতিল করা হয়েছে।",
        product: this.serializeProduct(invite.product),
      };
    }

    if (invite.expiresAt <= new Date()) {
      return {
        valid: false,
        reason: "expired",
        message: "দুঃখিত, এই রিভিউ লিংকটির মেয়াদ শেষ হয়ে গেছে।",
        expiresAt: invite.expiresAt,
        product: this.serializeProduct(invite.product),
      };
    }

    if (invite.usedCount >= invite.maxUses) {
      return {
        valid: false,
        reason: "exhausted",
        message: "এই রিভিউ লিংকটির মাধ্যমে ইতোমধ্যে রিভিউ জমা দেওয়া হয়েছে।",
        expiresAt: invite.expiresAt,
        product: this.serializeProduct(invite.product),
      };
    }

    return {
      valid: true,
      token: invite.token,
      customerName: invite.customerName,
      expiresAt: invite.expiresAt,
      remainingUses: Math.max(0, invite.maxUses - invite.usedCount),
      product: this.serializeProduct(invite.product),
    };
  }

  public async submitReviewByInviteToken(
    token: string,
    data: SubmitInviteReviewDTO,
    actor: ActorContext,
  ) {
    const cleanToken = token.trim();
    const invite = await this.prisma.reviewInvite.findUnique({
      where: { token: cleanToken },
    });
    if (!invite) {
      throw new NotFoundError("Review link");
    }
    return this.addReview(
      invite.productId,
      {
        reviewToken: cleanToken,
        userName: data.userName,
        rating: data.rating,
        comment: data.comment,
      },
      actor,
    );
  }

  public async addReview(
    productId: string,
    data: CreateReviewDTO,
    actor: ActorContext,
  ) {
    const cleanToken = (data.reviewToken || "").trim();
    if (!cleanToken) {
      throw new AuthorizationError(
        "রিভিউ দেওয়ার জন্য অ্যাডমিনের পাঠানো বৈধ রিভিউ লিংক প্রয়োজন",
      );
    }

    const invite = await this.prisma.reviewInvite.findUnique({
      where: { token: cleanToken },
    });
    if (!invite || invite.productId !== productId) {
      throw new AuthorizationError("এই প্রোডাক্টের জন্য রিভিউ লিংকটি সঠিক নয়");
    }
    if (invite.isRevoked) {
      throw new AuthorizationError("এই রিভিউ লিংকটি বাতিল করা হয়েছে");
    }
    if (invite.expiresAt <= new Date()) {
      throw new AuthorizationError("এই রিভিউ লিংকটির মেয়াদ শেষ হয়ে গেছে");
    }
    if (invite.usedCount >= invite.maxUses) {
      throw new AuthorizationError("এই রিভিউ লিংকটির ব্যবহারসীমা শেষ হয়ে গেছে");
    }

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundError("Product");
    }

    let userName = data.userName?.trim() || invite.customerName?.trim() || "ভেরিফায়েড ক্রেতা";
    if (actor.userId && !data.userName) {
      const u = await this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { displayName: true, firstName: true },
      });
      if (u) userName = u.displayName || u.firstName;
    }

    const review = await this.prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          productId: product.id,
          userId: actor.userId ?? null,
          userName,
          rating: data.rating,
          comment: data.comment,
          verified: true,
        },
      });

      await tx.reviewInvite.update({
        where: { id: invite.id },
        data: { usedCount: { increment: 1 } },
      });

      const stats = await tx.review.aggregate({
        where: { productId: product.id },
        _avg: { rating: true },
        _count: { id: true },
      });

      await tx.product.update({
        where: { id: product.id },
        data: {
          rating: Number((stats._avg.rating || 5).toFixed(1)),
          reviewsCount: stats._count.id,
        },
      });

      return created;
    });

    invalidatePublicStoreCache();
    return review;
  }

  public async askQuestion(
    productId: string,
    data: CreateQuestionDTO,
    actor: ActorContext,
  ) {
    const isUuid = UUID_REGEX.test(productId);
    const product = await this.prisma.product.findFirst({
      where: isUuid ? { id: productId } : { slug: productId },
    });
    if (!product) {
      throw new NotFoundError("Product");
    }

    const created = await this.prisma.productQuestion.create({
      data: {
        productId: product.id,
        deviceId: actor.deviceId || null,
        userId: actor.userId ?? null,
        question: data.question,
      },
    });
    invalidatePublicStoreCache();
    return created;
  }

  public async validateCoupon(data: ValidateCouponDTO) {
    const code = data.code.trim().toUpperCase();
    const coupon = await this.prisma.coupon.findUnique({
      where: { code },
    });

    if (!coupon || !coupon.isActive) {
      throw new BadRequestError("দুঃখিত, কুপন কোডটি সঠিক নয় বা মেয়াদ শেষ হয়েছে");
    }
    if (data.subtotal < coupon.minOrderAmount) {
      throw new BadRequestError(
        `এই কুপনের জন্য কমপক্ষে Tk ${coupon.minOrderAmount} টাকার অর্ডার করতে হবে`,
      );
    }

    const discountAmount = Math.round(
      (data.subtotal * coupon.discountPercent) / 100,
    );

    return {
      code: coupon.code,
      discountPercent: coupon.discountPercent,
      minOrderAmount: coupon.minOrderAmount,
      discountAmount,
    };
  }

  public async createOrder(data: CreateOrderDTO, actor: ActorContext) {
    const siteConfig = await this.getSiteConfigOrDefault();

    interface PreparedOrderItem {
      productId: string;
      productName: string;
      productImage: string;
      selectedSize: string | null;
      selectedOption: string | null;
      quantity: number;
      unitPrice: number;
    }

    const preparedItems: PreparedOrderItem[] = [];
    const isDirectOrder = Boolean(
      data.directItems && data.directItems.length > 0,
    );

    if (isDirectOrder && data.directItems) {
      for (const reqItem of data.directItems) {
        const product = await this.prisma.product.findUnique({
          where: { id: reqItem.productId },
        });
        if (!product || !product.isActive) {
          throw new NotFoundError("Product");
        }
        const unitPrice = this.resolveUnitPrice(
          product,
          reqItem.selectedOption,
        );
        preparedItems.push({
          productId: product.id,
          productName: product.name,
          productImage: product.image,
          selectedSize: reqItem.selectedSize || product.sizes[0] || "৫২",
          selectedOption: reqItem.selectedOption || "শুধু বোরকা",
          quantity: reqItem.quantity,
          unitPrice,
        });
      }
    } else {
      const cartItems = await this.prisma.cartItem.findMany({
        where: this.ownershipWhere(actor),
        include: { product: true },
      });
      if (cartItems.length === 0) {
        throw new BadRequestError("আপনার কার্টে কোনো প্রোডাক্ট নেই");
      }
      for (const ci of cartItems) {
        const unitPrice = this.resolveUnitPrice(ci.product, ci.selectedOption);
        preparedItems.push({
          productId: ci.productId,
          productName: ci.product.name,
          productImage: ci.product.image,
          selectedSize: ci.selectedSize,
          selectedOption: ci.selectedOption,
          quantity: ci.quantity,
          unitPrice,
        });
      }
    }

    const subtotal = preparedItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0,
    );

    let discountAmount = 0;
    let appliedCouponCode: string | null = null;
    if (data.couponCode && data.couponCode.trim()) {
      const coupon = await this.prisma.coupon.findUnique({
        where: { code: data.couponCode.trim().toUpperCase() },
      });
      if (coupon && coupon.isActive && subtotal >= coupon.minOrderAmount) {
        discountAmount = Math.round((subtotal * coupon.discountPercent) / 100);
        appliedCouponCode = coupon.code;
      }
    }

    // Server-side authoritative delivery calculation including admin "Free Delivery All" toggle
    let deliveryFee = 0;
    if (siteConfig.isFreeDeliveryAll) {
      deliveryFee = 0;
    } else if (
      siteConfig.freeDeliveryThreshold > 0 &&
      subtotal >= siteConfig.freeDeliveryThreshold
    ) {
      deliveryFee = 0;
    } else {
      deliveryFee =
        data.deliveryZone === "dhaka"
          ? siteConfig.deliveryFeeInsideDhaka
          : siteConfig.deliveryFeeOutsideDhaka;
    }

    const grandTotal = Math.max(0, subtotal - discountAmount + deliveryFee);
    const orderNumber = `SMRI-${Date.now().toString().slice(-6)}-${Math.floor(
      1000 + Math.random() * 9000,
    )}`;

    const createdOrder = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: actor.userId ?? null,
          deviceId: actor.deviceId,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          customerAddress: data.customerAddress,
          orderNote: data.orderNote ?? null,
          deliveryZone: data.deliveryZone,
          deliveryFee,
          subtotal,
          discountAmount,
          grandTotal,
          couponCode: appliedCouponCode,
          paymentMethod: data.paymentMethod,
          transactionId: data.transactionId ?? null,
          status: "pending",
          items: {
            create: preparedItems,
          },
        },
        include: { items: true },
      });

      for (const item of preparedItems) {
        const currentProduct = await tx.product.findUnique({
          where: { id: item.productId },
          select: { stockCount: true },
        });
        if (currentProduct) {
          const nextStock = Math.max(
            0,
            currentProduct.stockCount - item.quantity,
          );
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stockCount: nextStock,
              inStock: nextStock > 0,
            },
          });
        }
      }

      if (!isDirectOrder) {
        await tx.cartItem.deleteMany({
          where: this.ownershipWhere(actor),
        });
      }

      await tx.userActivity.create({
        data: {
          deviceId: actor.deviceId,
          userId: actor.userId ?? null,
          actionType: "ORDER_PLACED",
          productId: preparedItems[0]?.productId ?? null,
          title: `অর্ডার কনফার্ম হয়েছে (${order.orderNumber}) — Tk ${order.grandTotal}`,
          metadata: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            grandTotal: order.grandTotal,
            itemCount: preparedItems.length,
          },
        },
      });

      return order;
    });

    invalidatePublicStoreCache();
    const updatedCart = await this.getCart(actor);
    return { order: createdOrder, cart: updatedCart };
  }
}
