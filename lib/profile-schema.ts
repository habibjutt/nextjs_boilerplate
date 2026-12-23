import { z } from "zod";
import { isValidPhoneNumber } from "libphonenumber-js/min";

// Shared by PATCH /api/user/profile and the updateProfile action.
export const profileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be at most 100 characters"),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || isValidPhoneNumber(v), "Please enter a valid phone number")
    .nullish(),
});
