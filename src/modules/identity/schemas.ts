import { z } from "zod";
import { STAFF_ROLES } from "./roles";

const password = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(72, "Use at most 72 characters");

export const signInSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const addMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the person's name").max(120, "Use a shorter name"),
  email: z.email("Enter a valid email address").toLowerCase(),
  role: z.enum(STAFF_ROLES, "Choose a role"),
  password,
});

export const setActiveSchema = z.object({
  memberId: z.uuid(),
  active: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "The passwords do not match",
  });

export const changeRoleSchema = z.object({ memberId: z.uuid(), role: z.enum(STAFF_ROLES, "Choose a role") });

export const resetPasswordSchema = z.object({ memberId: z.uuid(), password });
