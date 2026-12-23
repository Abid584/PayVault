// Shared form rules (plan 4.0 to 4.20). Phone, amount and code values come out normalized.
import { z } from "zod";
import { parseAmount } from "./money";
import { normalizePhone } from "./phone";

export const amountSchema = z.string().transform((input, ctx) => {
  const amount = parseAmount(input);
  if (amount === null) {
    ctx.addIssue({ code: "custom", message: "Enter an amount above 0 with at most 2 decimals" });
    return z.NEVER;
  }
  return amount;
});

export const phoneSchema = z.string().transform((input, ctx) => {
  const phone = normalizePhone(input);
  if (phone === null) {
    ctx.addIssue({ code: "custom", message: "Enter a mobile number like 0300 1234567" });
    return z.NEVER;
  }
  return phone;
});

export const noteSchema = z.string().max(140, "Keep the note under 140 characters");

// The same pattern as the CHECK constraint on users.email.
export const emailSchema = z
  .string()
  .trim()
  .max(255, "Enter a shorter email address")
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address");

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Enter your name (at least 2 characters)")
  .max(100, "Keep the name under 100 characters");

export const newPasswordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const merchantCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,12}$/, "Use 6 to 12 letters and digits");

export const businessNameSchema = z
  .string()
  .trim()
  .min(2, "Enter the business name (at least 2 characters)")
  .max(120, "Keep the name under 120 characters");

export const accountLast4Schema = z.string().regex(/^\d{4}$/, "Enter exactly 4 digits");

export const reversalReasonSchema = z
  .string()
  .trim()
  .min(3, "Give a reason (at least 3 characters)")
  .max(120, "Keep the reason under 120 characters");
