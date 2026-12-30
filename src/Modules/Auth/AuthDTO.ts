import { z } from "zod";

export const registerSchema = {
  body: z
    .object({
      fullName: z.string().trim().min(2).max(120).optional(),
      firstName: z.string().trim().min(1).max(60).optional(),
      lastName: z.string().trim().max(60).optional(),
      identifier: z.string().trim().min(4).max(160).optional(),
      email: z.string().trim().email("সঠিক ইমেইল দিন").optional(),
      phone: z.string().trim().min(8).max(30).optional(),
      password: z
        .string()
        .min(6, "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে")
        .max(100),
      address: z.string().trim().max(400).optional(),
    })
    .refine(
      (val) => Boolean(val.identifier || val.email || val.phone),
      "ইমেইল অথবা মোবাইল নম্বর অবশ্যই দিতে হবে",
    ),
};

export const loginSchema = {
  body: z
    .object({
      identifier: z.string().trim().min(3).max(160).optional(),
      email: z.string().trim().min(3).max(160).optional(),
      password: z.string().min(1, "পাসওয়ার্ড দিন"),
    })
    .refine(
      (val) => Boolean(val.identifier || val.email),
      "ইমেইল বা মোবাইল নম্বর দিন",
    ),
};

export const updateProfileSchema = {
  body: z.object({
    firstName: z.string().trim().min(1).max(60).optional(),
    lastName: z.string().trim().max(60).optional(),
    displayName: z.string().trim().min(1).max(120).optional(),
    phone: z.string().trim().min(8).max(30).optional(),
    address: z.string().trim().max(400).optional(),
    bio: z.string().trim().max(400).optional(),
    avatarUrl: z.string().trim().max(500).optional(),
  }),
};

export const updateAccountSecuritySchema = {
  body: z.object({
    firstName: z.string().trim().min(1).max(60).optional(),
    lastName: z.string().trim().max(60).optional(),
    displayName: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().email("সঠিক ইমেইল দিন").optional(),
    phone: z.string().trim().min(8).max(30).optional(),
    address: z.string().trim().max(400).optional(),
    bio: z.string().trim().max(400).optional(),
    currentPassword: z.string().min(1).optional(),
    newPassword: z
      .string()
      .min(6, "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে")
      .max(100)
      .optional(),
  }),
};

export type RegisterDTO = z.infer<typeof registerSchema.body>;
export type LoginDTO = z.infer<typeof loginSchema.body>;
export type UpdateProfileDTO = z.infer<typeof updateProfileSchema.body>;
export type UpdateAccountSecurityDTO = z.infer<
  typeof updateAccountSecuritySchema.body
>;
