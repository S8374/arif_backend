import bcrypt from "bcrypt";
import { ActivityAction, Prisma, PrismaClient } from "@/prisma/generated/client";
import { AppLogger } from "@/core/logging/logger";
import {
  AuthenticationError,
  ConflictError,
  NotFoundError,
} from "@/core/errors/AppError";
import { signAuthToken } from "@/middleware/auth.middleware";
import {
  LoginDTO,
  RegisterDTO,
  UpdateAccountSecurityDTO,
  UpdateProfileDTO,
} from "./AuthDTO";

export interface MergedDeviceSummary {
  activitiesRestored: number;
  cartItemsMerged: number;
  wishlistMerged: number;
  ordersLinked: number;
}

export class AuthServices {
  private logger = new AppLogger("AuthServices");

  constructor(private readonly prisma: PrismaClient) {}

  private normalizePhoneVariants(rawPhone: string): string[] {
    const cleaned = rawPhone.replace(/[\s\-()]/g, "");
    const digitsOnly = cleaned.replace(/^\+?88/, "");
    const variants = new Set<string>([rawPhone.trim(), cleaned, digitsOnly]);
    if (digitsOnly.startsWith("01") && digitsOnly.length === 11) {
      variants.add(`+88${digitsOnly}`);
      variants.add(`88${digitsOnly}`);
    }
    return Array.from(variants).filter(Boolean);
  }

  private sanitizeUser(user: {
    id: string;
    email: string;
    phone: string | null;
    username: string | null;
    firstName: string;
    lastName: string;
    displayName: string | null;
    address: string | null;
    role: string;
    status: string;
    bio: string | null;
    avatarUrl: string | null;
    lastLoginAt: Date | null;
    createdAt: Date;
  }) {
    const isSyntheticPhoneEmail = user.email.endsWith("@phone.smri-atelier.local");
    return {
      id: user.id,
      email: isSyntheticPhoneEmail ? "" : user.email,
      displayEmail: isSyntheticPhoneEmail ? user.phone || "" : user.email,
      phone: user.phone,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      name:
        user.displayName ||
        [user.firstName, user.lastName].filter(Boolean).join(" ").trim(),
      displayName: user.displayName,
      address: user.address,
      role: user.role as "admin" | "user",
      status: user.status,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }

  /**
   * Atomically restore & merge all anonymous guest activity from this device
   * (cart, wishlist, orders, product Q&A, browsing/search activities) into the user account.
   */
  public async mergeDeviceActivityIntoUser(
    tx: Prisma.TransactionClient,
    deviceId: string,
    userId: string,
    authAction: "LOGIN" | "REGISTER",
  ): Promise<MergedDeviceSummary> {
    if (!deviceId) {
      return {
        activitiesRestored: 0,
        cartItemsMerged: 0,
        wishlistMerged: 0,
        ordersLinked: 0,
      };
    }

    // 1. Merge guest cart items into user cart without losing duplicates
    const guestCart = await tx.cartItem.findMany({
      where: { deviceId, userId: null },
    });
    const userCart = await tx.cartItem.findMany({
      where: { userId },
    });

    let cartItemsMerged = 0;
    for (const gItem of guestCart) {
      const existing = userCart.find(
        (uItem) =>
          uItem.productId === gItem.productId &&
          uItem.selectedSize === gItem.selectedSize &&
          uItem.selectedOption === gItem.selectedOption &&
          (uItem.selectedColor || "") === (gItem.selectedColor || ""),
      );
      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: existing.quantity + gItem.quantity },
        });
        await tx.cartItem.delete({ where: { id: gItem.id } });
      } else {
        await tx.cartItem.update({
          where: { id: gItem.id },
          data: { userId, deviceId },
        });
      }
      cartItemsMerged += gItem.quantity;
    }

    // 2. Merge guest wishlist items uniquely into user wishlist
    const guestWishlist = await tx.wishlistItem.findMany({
      where: { deviceId, userId: null },
    });
    const userWishlist = await tx.wishlistItem.findMany({
      where: { userId },
      select: { productId: true },
    });
    const existingWishSet = new Set(userWishlist.map((w) => w.productId));

    let wishlistMerged = 0;
    for (const gw of guestWishlist) {
      if (existingWishSet.has(gw.productId)) {
        await tx.wishlistItem.delete({ where: { id: gw.id } });
      } else {
        await tx.wishlistItem.update({
          where: { id: gw.id },
          data: { userId, deviceId },
        });
        existingWishSet.add(gw.productId);
        wishlistMerged += 1;
      }
    }

    // 3. Attach guest orders placed on this device
    const orderResult = await tx.order.updateMany({
      where: { deviceId, userId: null },
      data: { userId },
    });

    // 4. Attach guest Q&A questions from this device
    await tx.productQuestion.updateMany({
      where: { deviceId, userId: null },
      data: { userId },
    });

    // 5. Restore all guest UserActivity logs onto the user account
    const activityResult = await tx.userActivity.updateMany({
      where: { deviceId, userId: null },
      data: { userId },
    });

    // 6. Link DeviceSession to user
    await tx.deviceSession.upsert({
      where: { deviceId },
      update: { userId, lastActiveAt: new Date() },
      create: { deviceId, userId },
    });

    const summary: MergedDeviceSummary = {
      activitiesRestored: activityResult.count,
      cartItemsMerged,
      wishlistMerged,
      ordersLinked: orderResult.count,
    };

    // 7. Record auth restoration audit entry
    await tx.userActivity.create({
      data: {
        deviceId,
        userId,
        actionType: authAction as ActivityAction,
        title:
          summary.activitiesRestored > 0 ||
          summary.cartItemsMerged > 0 ||
          summary.ordersLinked > 0
            ? `ডিভাইস থেকে ${summary.activitiesRestored + summary.cartItemsMerged + summary.ordersLinked}টি পূর্ববর্তী অ্যাক্টিভিটি পুনরুদ্ধার করা হয়েছে`
            : authAction === "REGISTER"
              ? "নতুন অ্যাকাউন্ট তৈরি হয়েছে"
              : "অ্যাকাউন্টে সাইন ইন করা হয়েছে",
        metadata: summary as unknown as Prisma.InputJsonValue,
      },
    });

    return summary;
  }

  public async register(data: RegisterDTO, deviceId: string) {
    const rawIdentifier = (
      data.identifier ||
      data.email ||
      data.phone ||
      ""
    ).trim();
    const isEmail = rawIdentifier.includes("@");

    const resolvedEmail = data.email
      ? data.email.trim().toLowerCase()
      : isEmail
        ? rawIdentifier.toLowerCase()
        : `${rawIdentifier.replace(/[^a-zA-Z0-9]/g, "")}@phone.smri-atelier.local`;

    const resolvedPhone = data.phone
      ? data.phone.trim()
      : !isEmail
        ? rawIdentifier
        : null;

    const phoneVariants = resolvedPhone
      ? this.normalizePhoneVariants(resolvedPhone)
      : [];

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: resolvedEmail },
          ...(phoneVariants.length > 0
            ? [{ phone: { in: phoneVariants } }]
            : []),
        ],
      },
    });

    if (existing) {
      throw new ConflictError(
        "এই ইমেইল বা মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট তৈরি করা হয়েছে",
      );
    }

    const fullName = (
      data.fullName ||
      [data.firstName, data.lastName].filter(Boolean).join(" ") ||
      "SMRI Customer"
    ).trim();
    const nameParts = fullName.split(/\s+/);
    const firstName = data.firstName || nameParts[0] || "Customer";
    const lastName = data.lastName || nameParts.slice(1).join(" ") || "";

    const passwordHash = await bcrypt.hash(data.password, 10);

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: resolvedEmail,
          phone: resolvedPhone,
          firstName,
          lastName,
          displayName: fullName,
          address: data.address || null,
          role: "user",
          status: "active",
          password: passwordHash,
          lastLoginAt: new Date(),
        },
      });

      const mergedSummary = await this.mergeDeviceActivityIntoUser(
        tx,
        deviceId,
        user.id,
        "REGISTER",
      );

      return { user, mergedSummary };
    });

    const token = signAuthToken({
      id: result.user.id,
      email: result.user.email,
      role: result.user.role as "admin" | "user",
    });

    this.logger.info("Registered user and synced device activity", {
      userId: result.user.id,
      mergedSummary: result.mergedSummary,
    });

    return {
      user: this.sanitizeUser(result.user),
      token,
      mergedSummary: result.mergedSummary,
    };
  }

  public async login(data: LoginDTO, deviceId: string) {
    const rawIdentifier = (data.identifier || data.email || "").trim();
    const lower = rawIdentifier.toLowerCase();
    const phoneVariants = !lower.includes("@")
      ? this.normalizePhoneVariants(rawIdentifier)
      : [];

    const user = await this.prisma.user.findFirst({
      where: {
        isDeleted: false,
        OR: [
          { email: lower },
          { username: lower },
          ...(phoneVariants.length > 0
            ? [{ phone: { in: phoneVariants } }]
            : [{ phone: rawIdentifier }]),
        ],
      },
    });

    if (!user) {
      throw new AuthenticationError(
        "ইমেইল/মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়",
      );
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.password);
    if (!isPasswordValid) {
      throw new AuthenticationError(
        "ইমেইল/মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়",
      );
    }

    if (user.status !== "active") {
      throw new AuthenticationError("আপনার অ্যাকাউন্টটি সক্রিয় নয়");
    }

    const mergedSummary = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      return this.mergeDeviceActivityIntoUser(tx, deviceId, user.id, "LOGIN");
    });

    const token = signAuthToken({
      id: user.id,
      email: user.email,
      role: user.role as "admin" | "user",
    });

    return {
      user: this.sanitizeUser(user),
      token,
      mergedSummary,
    };
  }

  public async getMe(userId: string | undefined, deviceId: string) {
    const activityQuery = this.prisma.userActivity.findMany({
      where: userId
        ? { OR: [{ userId }, { deviceId }] }
        : { deviceId },
      orderBy: { createdAt: "desc" },
      take: 35,
      include: {
        product: {
          select: {
            id: true,
            slug: true,
            name: true,
            image: true,
            price: true,
          },
        },
      },
    });

    if (!userId) {
      const recentActivities = await activityQuery;
      return {
        authenticated: false,
        user: null,
        deviceId,
        recentActivities,
      };
    }

    const [recentActivities, user, deviceCount] = await Promise.all([
      activityQuery,
      this.prisma.user.findUnique({
        where: { id: userId },
      }),
      this.prisma.deviceSession.count({
        where: { userId },
      }),
    ]);

    if (!user || user.isDeleted) {
      return {
        authenticated: false,
        user: null,
        deviceId,
        recentActivities,
      };
    }

    return {
      authenticated: true,
      user: this.sanitizeUser(user),
      deviceId,
      linkedDevicesCount: deviceCount,
      recentActivities,
    };
  }

  public async updateProfile(userId: string, data: UpdateProfileDTO) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.isDeleted) {
      throw new NotFoundError("User");
    }

    if (data.phone && data.phone !== user.phone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: {
          phone: { in: this.normalizePhoneVariants(data.phone) },
          NOT: { id: userId },
        },
      });
      if (existingPhone) {
        throw new ConflictError("এই মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে");
      }
    }

    const nextDisplayName =
      data.displayName ||
      (data.firstName
        ? [data.firstName, data.lastName ?? user.lastName].filter(Boolean).join(" ")
        : undefined);

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(nextDisplayName !== undefined ? { displayName: nextDisplayName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      },
    });

    return this.sanitizeUser(updated);
  }

  public async updateAccountSecurity(
    userId: string,
    data: UpdateAccountSecurityDTO,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.isDeleted) {
      throw new NotFoundError("User");
    }

    const normalizedEmail = data.email
      ? data.email.trim().toLowerCase()
      : undefined;

    if (normalizedEmail && normalizedEmail !== user.email) {
      const emailTaken = await this.prisma.user.findFirst({
        where: { email: normalizedEmail, NOT: { id: userId } },
      });
      if (emailTaken) {
        throw new ConflictError("এই ইমেইলটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে");
      }
    }

    if (data.phone && data.phone !== user.phone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: {
          phone: { in: this.normalizePhoneVariants(data.phone) },
          NOT: { id: userId },
        },
      });
      if (existingPhone) {
        throw new ConflictError("এই মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে");
      }
    }

    let nextPasswordHash: string | undefined;
    if (data.newPassword) {
      if (!data.currentPassword) {
        throw new AuthenticationError(
          "পাসওয়ার্ড পরিবর্তন করতে আপনার বর্তমান পাসওয়ার্ড দিন",
        );
      }
      const matches = await bcrypt.compare(data.currentPassword, user.password);
      if (!matches) {
        throw new AuthenticationError("আপনার বর্তমান পাসওয়ার্ড সঠিক নয়");
      }
      nextPasswordHash = await bcrypt.hash(data.newPassword, 10);
    }

    const nextDisplayName =
      data.displayName ||
      (data.firstName
        ? [data.firstName, data.lastName ?? user.lastName]
            .filter(Boolean)
            .join(" ")
        : undefined);

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(nextDisplayName !== undefined
          ? { displayName: nextDisplayName }
          : {}),
        ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
        ...(nextPasswordHash ? { password: nextPasswordHash } : {}),
      },
    });

    const token = signAuthToken({
      id: updated.id,
      email: updated.email,
      role: updated.role as "admin" | "user",
    });

    return {
      user: this.sanitizeUser(updated),
      token,
    };
  }
}
