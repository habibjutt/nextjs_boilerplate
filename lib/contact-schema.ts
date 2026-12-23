import { z } from 'zod';
// Not 'react-phone-number-input': that package pulls React components, which crash when a server action imports them.
// This is the same check (the package re-exports it with the same metadata), without the React part.
import { isValidPhoneNumber } from 'libphonenumber-js/min';

// One schema for the form (client) and the server action, so they can never disagree.
// Not a "use server" file: those may only export async functions.

export const CONTACT_LIMITS = { name: 100, email: 254, phone: 20, message: 5000 } as const;

// Control characters break email headers and logs. Messages may still use \t \n \r.
const CONTROL = /[\u0000-\u001F\u007F]/;
const CONTROL_EXCEPT_NEWLINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export const contactSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(CONTACT_LIMITS.name, `Name must be at most ${CONTACT_LIMITS.name} characters`)
    .refine((v) => !CONTROL.test(v), 'Name contains invalid characters')
    .refine((v) => /\p{L}/u.test(v), 'Name must contain at least one letter'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .max(CONTACT_LIMITS.email, 'Email is too long')
    .email('Please enter a valid email address'),
  // Optional: empty string is fine. Anything else is checked by the same library as the PhoneInput
  // field (react-phone-number-input is built on it), so the form and the server agree.
  phoneNumber: z
    .string()
    .trim()
    .max(CONTACT_LIMITS.phone, `Phone number must be at most ${CONTACT_LIMITS.phone} characters`)
    .refine((v) => v === '' || isValidPhoneNumber(v), 'Please enter a valid phone number')
    .optional(),
  message: z
    .string()
    .trim()
    .min(10, 'Message must be at least 10 characters')
    .max(CONTACT_LIMITS.message, `Message must be at most ${CONTACT_LIMITS.message} characters`)
    .refine((v) => !CONTROL_EXCEPT_NEWLINE.test(v), 'Message contains invalid characters'),
});

export type ContactFormData = z.infer<typeof contactSchema>;
export type ContactField = keyof ContactFormData;

/** First error message per field. */
export function contactFieldErrors(error: z.ZodError): Partial<Record<ContactField, string>> {
  const out: Partial<Record<ContactField, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as ContactField | undefined;
    if (field && !out[field]) out[field] = issue.message;
  }
  return out;
}
