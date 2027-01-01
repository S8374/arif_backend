import crypto from "crypto";
import bcrypt from "bcrypt";
import { Prisma, PrismaClient } from "@/prisma/generated/client";
import { BadRequestError, ConflictError, NotFoundError } from "@/core/errors/AppError";
import { invalidatePublicStoreCache } from "@/lib/storeCache";

export class AdminServices {
  constructor(private readonly prisma: PrismaClient) {}

  private toSlug(input: string, suffixPrefix = "item"): string {
    const clean = input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return clean || `${suffixPrefix}-${Date.now().toString(36)}`;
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

    const { reviews: _omitReviews, _count: _omitCount, ...rest } = p;
    void _omitReviews;
    void _omitCount;

    return {
      ...rest,
      reviewsCount: computedCount,
      rating: computedRating,
      category:
        typeof p.category === "string" ? p.category : p.category?.name || "",
      categorySlug: p.category?.slug || p.categorySlug || "",
    };
  }

  public async getOverview() {
    const [
      siteConfig,
      navbarItems,
      marquees,
      heroSlides,
      sections,
      categories,
      products,
      orders,
      coupons,
      users,
      questions,
      reviews,
      reviewInvites,
      recentActivities,
      guestDeviceCount,
    ] = await Promise.all([
      this.prisma.siteConfig.findUnique({ where: { id: "default" } }),
      this.prisma.navbarItem.findMany({
        orderBy: { sortOrder: "asc" },
        include: {
          children: { orderBy: { sortOrder: "asc" } },
        },
      }),
      this.prisma.marqueeItem.findMany({ orderBy: { sortOrder: "asc" } }),
      this.prisma.heroSlide.findMany({ orderBy: { sortOrder: "asc" } }),
      this.prisma.homeSection.findMany({ orderBy: { sortOrder: "asc" } }),
      this.prisma.category.findMany({
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { products: true } } },
      }),
      this.prisma.product.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          reviews: { select: { rating: true } },
        },
      }),
      this.prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          items: true,
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              phone: true,
            },
          },
        },
      }),
      this.prisma.coupon.findMany({ orderBy: { createdAt: "desc" } }),
      this.prisma.user.findMany({
        where: { isDeleted: false },
        orderBy: { createdAt: "desc" },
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
          lastLoginAt: true,
          createdAt: true,
          _count: {
            select: {
              orders: true,
              activities: true,
              deviceSessions: true,
            },
          },
        },
      }),
      this.prisma.productQuestion.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          product: { select: { id: true, name: true, slug: true } },
          user: { select: { id: true, displayName: true, firstName: true } },
        },
      }),
      this.prisma.review.findMany({
        orderBy: { createdAt: "desc" },
        take: 80,
        include: {
          product: {
            select: { id: true, name: true, slug: true, image: true },
          },
        },
      }),
      this.prisma.reviewInvite.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          product: {
            select: { id: true, name: true, slug: true, image: true },
          },
        },
      }),
      this.prisma.userActivity.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          user: {
            select: { id: true, displayName: true, firstName: true, email: true },
          },
          product: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.prisma.deviceSession.count(),
    ]);

    const topNavs = navbarItems.filter((n) => !n.parentId);
    const totalRevenue = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((acc, o) => acc + o.grandTotal, 0);
    const deliveredRevenue = orders
      .filter((o) => o.status === "delivered")
      .reduce((acc, o) => acc + o.grandTotal, 0);
    const pendingOrders = orders.filter((o) => o.status === "pending").length;

    return {
      stats: {
        totalOrders: orders.length,
        pendingOrders,
        totalRevenue,
        deliveredRevenue,
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.isActive).length,
        totalCategories: categories.length,
        totalUsers: users.length,
        guestDeviceCount,
      },
      siteConfig,
      navbarItems: topNavs,
      allNavbarItems: navbarItems,
      marquees,
      heroSlides,
      sections,
      categories,
      products: products.map((p) => this.serializeProduct(p)),
      orders,
      coupons,
      users: users.map((u) => ({
        ...u,
        email: u.email.endsWith("@phone.smri-atelier.local") ? "" : u.email,
      })),
      questions,
      reviews,
      reviewInvites,
      recentActivities,
    };
  }

  public async updateSiteConfig(data: Record<string, any>) {
    const cleanData = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    );
    const updated = await this.prisma.siteConfig.upsert({
      where: { id: "default" },
      update: cleanData,
      create: { id: "default", ...cleanData },
    });
    invalidatePublicStoreCache();
    return updated;
  }

  // Navbar CRUD
  public async createNavbarItem(data: {
    label: string;
    href: string;
    sortOrder?: number;
    isVisible?: boolean;
    isHighlighted?: boolean;
    parentId?: string | null;
  }) {
    if (data.parentId) {
      const parent = await this.prisma.navbarItem.findUnique({
        where: { id: data.parentId },
      });
      if (!parent) throw new NotFoundError("Parent navbar item");
    }
    const created = await this.prisma.navbarItem.create({
      data: {
        label: data.label,
        href: data.href,
        sortOrder: data.sortOrder ?? 0,
        isVisible: data.isVisible ?? true,
        isHighlighted: data.isHighlighted ?? false,
        parentId: data.parentId ?? null,
      },
      include: { children: true },
    });
    invalidatePublicStoreCache();
    return created;
  }

  public async updateNavbarItem(id: string, data: Record<string, any>) {
    if (data.parentId === id) {
      throw new BadRequestError("কোনো মেনু নিজের সাব-মেনু হতে পারে না");
    }
    const updated = await this.prisma.navbarItem.update({
      where: { id },
      data,
      include: { children: { orderBy: { sortOrder: "asc" } } },
    });
    invalidatePublicStoreCache();
    return updated;
  }

  public async deleteNavbarItem(id: string) {
    await this.prisma.navbarItem.delete({ where: { id } });
    invalidatePublicStoreCache();
    return { deleted: true };
  }

  // Marquee CRUD
  public async createMarquee(data: {
    text: string;
    sortOrder?: number;
    isActive?: boolean;
  }) {
    const created = await this.prisma.marqueeItem.create({ data });
    invalidatePublicStoreCache();
    return created;
  }

  public async updateMarquee(id: string, data: Record<string, any>) {
    const updated = await this.prisma.marqueeItem.update({ where: { id }, data });
    invalidatePublicStoreCache();
    return updated;
  }

  public async deleteMarquee(id: string) {
    await this.prisma.marqueeItem.delete({ where: { id } });
    invalidatePublicStoreCache();
    return { deleted: true };
  }

  // Hero Slides CRUD
  public async createHeroSlide(data: any) {
    const created = await this.prisma.heroSlide.create({ data });
    invalidatePublicStoreCache();
    return created;
  }

  public async updateHeroSlide(id: string, data: any) {
    const updated = await this.prisma.heroSlide.update({ where: { id }, data });
    invalidatePublicStoreCache();
    return updated;
  }

  public async deleteHeroSlide(id: string) {
    await this.prisma.heroSlide.delete({ where: { id } });
    invalidatePublicStoreCache();
    return { deleted: true };
  }

  // Home Sections CRUD
  public async createSection(data: any) {
    const key = data.key
      ? this.toSlug(data.key, "section")
      : this.toSlug(data.title, "section");
    const existing = await this.prisma.homeSection.findUnique({ where: { key } });
    const finalKey = existing ? `${key}-${Date.now().toString().slice(-4)}` : key;

    const created = await this.prisma.homeSection.create({
      data: {
        ...data,
        key: finalKey,
      },
    });
    invalidatePublicStoreCache();
    return created;
  }

  public async updateSection(id: string, data: any) {
    const updated = await this.prisma.homeSection.update({ where: { id }, data });
    invalidatePublicStoreCache();
    return updated;
  }

  public async deleteSection(id: string) {
    await this.prisma.homeSection.delete({ where: { id } });
    invalidatePublicStoreCache();
    return { deleted: true };
  }

  // Categories CRUD — automatically creates, syncs & cleans up the matching Homepage Section
  public async createCategory(data: {
    name: string;
    slug?: string;
    image: string;
    sortOrder?: number;
    isActive?: boolean;
    showInStrip?: boolean;
  }) {
    let slug = this.toSlug(data.slug || data.name, "cat");
    const existing = await this.prisma.category.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const cat = await tx.category.create({
        data: {
          name: data.name,
          slug,
          image: data.image,
          sortOrder: data.sortOrder ?? 0,
          isActive: data.isActive ?? true,
          showInStrip: data.showInStrip ?? true,
        },
        include: { _count: { select: { products: true } } },
      });

      const existingSection = await tx.homeSection.findFirst({
        where: {
          filterType: "category",
          filterCategorySlug: cat.slug,
        },
      });
      if (!existingSection) {
        const keyTaken = await tx.homeSection.findUnique({
          where: { key: cat.slug },
        });
        const sectionKey = keyTaken
          ? `${cat.slug}-${Date.now().toString().slice(-4)}`
          : cat.slug;
        await tx.homeSection.create({
          data: {
            key: sectionKey,
            title: cat.name,
            subtitle: null,
            filterType: "category",
            filterCategorySlug: cat.slug,
            initialLimit: 8,
            sortOrder: (cat.sortOrder ?? 10) + 10,
            isVisible: cat.isActive ?? true,
          },
        });
      }

      return cat;
    });

    invalidatePublicStoreCache();
    return created;
  }

  public async updateCategory(id: string, data: Record<string, any>) {
    const before = await this.prisma.category.findUnique({ where: { id } });
    if (!before) {
      throw new NotFoundError("Category");
    }

    const patch: Record<string, any> = { ...data };
    if (typeof data.slug === "string" && data.slug.trim()) {
      let nextSlug = this.toSlug(data.slug, "cat");
      if (nextSlug !== before.slug) {
        const clash = await this.prisma.category.findUnique({
          where: { slug: nextSlug },
        });
        if (clash && clash.id !== id) {
          nextSlug = `${nextSlug}-${Date.now().toString().slice(-4)}`;
        }
      }
      patch.slug = nextSlug;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const cat = await tx.category.update({
        where: { id },
        data: patch,
        include: { _count: { select: { products: true } } },
      });

      const linkedSections = await tx.homeSection.findMany({
        where: {
          filterType: "category",
          filterCategorySlug: before.slug,
        },
      });

      if (linkedSections.length === 0) {
        const keyTaken = await tx.homeSection.findUnique({
          where: { key: cat.slug },
        });
        const sectionKey = keyTaken
          ? `${cat.slug}-${Date.now().toString().slice(-4)}`
          : cat.slug;
        await tx.homeSection.create({
          data: {
            key: sectionKey,
            title: cat.name,
            subtitle: null,
            filterType: "category",
            filterCategorySlug: cat.slug,
            initialLimit: 8,
            sortOrder: (cat.sortOrder ?? 10) + 10,
            isVisible: cat.isActive ?? true,
          },
        });
      } else {
        for (const sec of linkedSections) {
          const secPatch: Record<string, any> = {};
          if (cat.slug !== before.slug) {
            secPatch.filterCategorySlug = cat.slug;
            if (sec.key === before.slug) {
              const keyClash = await tx.homeSection.findUnique({
                where: { key: cat.slug },
              });
              if (!keyClash || keyClash.id === sec.id) {
                secPatch.key = cat.slug;
              }
            }
          }
          if (typeof patch.name === "string" && sec.title === before.name) {
            secPatch.title = cat.name;
          }
          if (typeof patch.isActive === "boolean") {
            secPatch.isVisible = cat.isActive;
          }
          if (Object.keys(secPatch).length > 0) {
            await tx.homeSection.update({
              where: { id: sec.id },
              data: secPatch,
            });
          }
        }
      }

      return cat;
    });

    invalidatePublicStoreCache();
    return updated;
  }

  public async deleteCategory(id: string) {
    const count = await this.prisma.product.count({
      where: { categoryId: id },
    });
    if (count > 0) {
      throw new ConflictError(
        "এই ক্যাটাগরির অধীনে প্রোডাক্ট রয়েছে। আগে প্রোডাক্ট অন্য ক্যাটাগরিতে সরান বা ডিলিট করুন।",
      );
    }
    const deleted = await this.prisma.category.delete({ where: { id } });
    await this.prisma.homeSection.deleteMany({
      where: {
        filterType: "category",
        filterCategorySlug: deleted.slug,
      },
    });
    invalidatePublicStoreCache();
    return { deleted: true };
  }

  // Products CRUD
  public async createProduct(data: any) {
    let slug = this.toSlug(data.slug || data.name, "product");
    const existing = await this.prisma.product.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const discountPercentage =
      data.discountPercentage ??
      (data.originalPrice && data.originalPrice > data.price
        ? Math.round(
            ((data.originalPrice - data.price) / data.originalPrice) * 100,
          )
        : 0);

    const created = await this.prisma.product.create({
      data: {
        ...data,
        slug,
        discountPercentage,
        images:
          data.images && data.images.length > 0 ? data.images : [data.image],
        packageOptions: (data.packageOptions ?? [
          { label: "শুধু বোরকা", price: data.price },
          { label: "হিজাব সহ", price: data.price + 200 },
        ]) as Prisma.InputJsonValue,
        ...(data.sizeChart !== undefined
          ? {
              sizeChart:
                data.sizeChart === null
                  ? Prisma.JsonNull
                  : (data.sizeChart as Prisma.InputJsonValue),
            }
          : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        reviews: { select: { rating: true } },
      },
    });
    invalidatePublicStoreCache();
    return this.serializeProduct(created);
  }

  public async updateProduct(id: string, data: any) {
    const nextData: Record<string, any> = { ...data };
    if (typeof nextData.slug === "string") {
      const trimmedSlug = nextData.slug.trim();
      if (trimmedSlug) {
        const cleanSlug = this.toSlug(trimmedSlug, "product");
        const clash = await this.prisma.product.findFirst({
          where: { slug: cleanSlug, NOT: { id } },
          select: { id: true },
        });
        nextData.slug = clash
          ? `${cleanSlug}-${Date.now().toString().slice(-4)}`
          : cleanSlug;
      } else {
        delete nextData.slug;
      }
    } else if (nextData.slug === null) {
      delete nextData.slug;
    }

    if (
      nextData.discountPercentage === undefined &&
      typeof nextData.price === "number"
    ) {
      if (
        typeof nextData.originalPrice === "number" &&
        nextData.originalPrice > nextData.price
      ) {
        nextData.discountPercentage = Math.round(
          ((nextData.originalPrice - nextData.price) / nextData.originalPrice) *
            100,
        );
      } else if (nextData.originalPrice === null) {
        nextData.discountPercentage = null;
      }
    }

    if (nextData.sizeChart === null) {
      nextData.sizeChart = Prisma.JsonNull;
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: nextData,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        reviews: { select: { rating: true } },
      },
    });
    invalidatePublicStoreCache();
    return this.serializeProduct(updated);
  }

  public async deleteProduct(id: string) {
    const orderItemCount = await this.prisma.orderItem.count({
      where: { productId: id },
    });
    if (orderItemCount > 0) {
      await this.prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      invalidatePublicStoreCache();
      return {
        archived: true,
        message:
          "এই প্রোডাক্টের অর্ডার ইতিহাস থাকায় এটি স্থায়ীভাবে মুছে না ফেলে স্টোর থেকে হাইড করা হয়েছে।",
      };
    }
    await this.prisma.product.delete({ where: { id } });
    invalidatePublicStoreCache();
    return { deleted: true, archived: false };
  }

  // Orders Management
  public async updateOrderStatus(
    id: string,
    data: { status: string; courierName?: string | null },
  ) {
    return this.prisma.order.update({
      where: { id },
      data: {
        status: data.status as any,
        ...(data.courierName !== undefined
          ? { courierName: data.courierName }
          : {}),
      },
      include: {
        items: true,
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
      },
    });
  }

  public async deleteOrder(id: string) {
    await this.prisma.order.delete({ where: { id } });
    return { deleted: true };
  }

  // Coupons CRUD
  public async createCoupon(data: {
    code: string;
    discountPercent: number;
    minOrderAmount?: number;
    isActive?: boolean;
  }) {
    return this.prisma.coupon.create({
      data: {
        code: data.code.trim().toUpperCase(),
        discountPercent: data.discountPercent,
        minOrderAmount: data.minOrderAmount ?? 0,
        isActive: data.isActive ?? true,
      },
    });
  }

  public async updateCoupon(id: string, data: Record<string, any>) {
    return this.prisma.coupon.update({
      where: { id },
      data: {
        ...data,
        ...(data.code ? { code: String(data.code).trim().toUpperCase() } : {}),
      },
    });
  }

  public async deleteCoupon(id: string) {
    await this.prisma.coupon.delete({ where: { id } });
    return { deleted: true };
  }

  // Users Management
  public async updateUserRoleOrStatus(
    targetUserId: string,
    actingAdminId: string,
    data: { role?: "admin" | "user"; status?: string },
  ) {
    if (targetUserId === actingAdminId && data.role === "user") {
      throw new BadRequestError("আপনি নিজের অ্যাডমিন রোল পরিবর্তন করতে পারবেন না");
    }
    return this.prisma.user.update({
      where: { id: targetUserId },
      data: data as any,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        displayName: true,
        role: true,
        status: true,
      },
    });
  }

  public async updateUserByAdmin(
    targetUserId: string,
    actingAdminId: string,
    data: {
      displayName?: string;
      email?: string;
      phone?: string | null;
      address?: string | null;
      role?: "admin" | "user";
      status?: string;
      newPassword?: string;
    },
  ) {
    if (targetUserId === actingAdminId && data.role === "user") {
      throw new BadRequestError("আপনি নিজের অ্যাডমিন রোল পরিবর্তন করতে পারবেন না");
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!existing || existing.isDeleted) {
      throw new NotFoundError("User");
    }

    const normalizedEmail = data.email
      ? data.email.trim().toLowerCase()
      : undefined;

    if (normalizedEmail && normalizedEmail !== existing.email) {
      const taken = await this.prisma.user.findFirst({
        where: { email: normalizedEmail, NOT: { id: targetUserId } },
      });
      if (taken) {
        throw new ConflictError("এই ইমেইলটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে");
      }
    }

    if (data.phone && data.phone !== existing.phone) {
      const taken = await this.prisma.user.findFirst({
        where: { phone: data.phone, NOT: { id: targetUserId } },
      });
      if (taken) {
        throw new ConflictError("এই মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে");
      }
    }

    const nameParts = (data.displayName || "").trim().split(/\s+/);
    const passwordHash = data.newPassword
      ? await bcrypt.hash(data.newPassword, 10)
      : undefined;

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        ...(data.displayName !== undefined
          ? {
              displayName: data.displayName,
              firstName: nameParts[0] || existing.firstName,
              lastName: nameParts.slice(1).join(" ") || existing.lastName,
            }
          : {}),
        ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.role !== undefined ? { role: data.role } : {}),
        ...(data.status !== undefined ? { status: data.status as any } : {}),
        ...(passwordHash ? { password: passwordHash } : {}),
      },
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
      },
    });
  }

  // Q&A Management
  public async answerQuestion(id: string, answer: string) {
    const updated = await this.prisma.productQuestion.update({
      where: { id },
      data: { answer },
    });
    invalidatePublicStoreCache();
    return updated;
  }

  public async deleteQuestion(id: string) {
    await this.prisma.productQuestion.delete({ where: { id } });
    invalidatePublicStoreCache();
    return { deleted: true };
  }

  // Product Reviews Management (Admin can add / remove reviews on any product)
  public async createProductReview(
    productId: string,
    data: {
      userName: string;
      rating: number;
      comment: string;
      verified?: boolean;
    },
    adminUserId?: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundError("Product");
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          productId: product.id,
          userId: adminUserId ?? null,
          userName: data.userName.trim(),
          rating: data.rating,
          comment: data.comment.trim(),
          verified: data.verified !== false,
        },
        include: {
          product: {
            select: { id: true, name: true, slug: true, image: true },
          },
        },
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
    return result;
  }

  public async deleteProductReview(reviewId: string) {
    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });
    if (!existing) {
      throw new NotFoundError("Review");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.review.delete({ where: { id: reviewId } });
      const stats = await tx.review.aggregate({
        where: { productId: existing.productId },
        _avg: { rating: true },
        _count: { id: true },
      });

      await tx.product.update({
        where: { id: existing.productId },
        data: {
          rating: stats._count.id > 0 ? Number((stats._avg.rating || 5).toFixed(1)) : 0,
          reviewsCount: stats._count.id,
        },
      });
    });

    invalidatePublicStoreCache();
    return { deleted: true };
  }

  public async uploadMediaAssets(
    items: Array<{ filename?: string; mimeType: string; data: Buffer }>,
  ) {
    if (!items.length) {
      throw new BadRequestError("কোনো ইমেজ ফাইল পাওয়া যায়নি");
    }

    const saved = await Promise.all(
      items.map((item) =>
        this.prisma.mediaAsset.create({
          data: {
            filename: item.filename || null,
            mimeType: item.mimeType,
            data: new Uint8Array(item.data),
            size: item.data.byteLength,
          },
          select: {
            id: true,
            filename: true,
            mimeType: true,
            size: true,
          },
        }),
      ),
    );

    return saved.map((row) => ({
      id: row.id,
      filename: row.filename,
      mimeType: row.mimeType,
      size: row.size,
      url: `/api/backend/store/v1/media/${row.id}`,
    }));
  }

  // Expiring Review Invite Links (Admin -> Verified Customer)
  public async createReviewInvite(data: {
    productId: string;
    customerName?: string | null;
    customerPhone?: string | null;
    note?: string | null;
    expiresInHours: number;
    maxUses: number;
  }) {
    const product = await this.prisma.product.findUnique({
      where: { id: data.productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundError("Product");
    }

    const token = crypto.randomBytes(12).toString("base64url");
    const expiresAt = new Date(
      Date.now() + Math.max(0.5, Number(data.expiresInHours) || 24) * 3600 * 1000,
    );

    return this.prisma.reviewInvite.create({
      data: {
        token,
        productId: product.id,
        customerName: data.customerName?.trim() || null,
        customerPhone: data.customerPhone?.trim() || null,
        note: data.note?.trim() || null,
        maxUses: Math.max(1, Number(data.maxUses) || 1),
        expiresAt,
      },
      include: {
        product: {
          select: { id: true, name: true, slug: true, image: true },
        },
      },
    });
  }

  public async revokeReviewInvite(id: string) {
    const existing = await this.prisma.reviewInvite.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundError("Review invite");

    return this.prisma.reviewInvite.update({
      where: { id },
      data: { isRevoked: !existing.isRevoked },
      include: {
        product: {
          select: { id: true, name: true, slug: true, image: true },
        },
      },
    });
  }

  public async deleteReviewInvite(id: string) {
    await this.prisma.reviewInvite.delete({ where: { id } });
    return { deleted: true };
  }
}
