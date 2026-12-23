'use server';

import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { EmailService } from '@/lib/email-service';
import { appConfig } from '@/lib/config';
import { getClientIdentifier, rateLimit } from '@/lib/security/rate-limiter';
import { turnstileSiteKey, verifyTurnstile } from '@/lib/turnstile';
import { contactSchema, contactFieldErrors, type ContactField, type ContactFormData } from '@/lib/contact-schema';

export async function submitContact(
  formData: ContactFormData,
  captchaToken?: string
): Promise<{ success: true } | { error: string; fieldErrors?: Partial<Record<ContactField, string>> }> {
  const parsed = contactSchema.safeParse(formData);

  if (!parsed.success) {
    const fieldErrors = contactFieldErrors(parsed.error);
    return { error: Object.values(fieldErrors)[0] ?? 'Invalid form data', fieldErrors };
  }

  const { fullName, email, message } = parsed.data;
  const phoneNumber = parsed.data.phoneNumber || undefined; // '' means not given

  // Capture the submitter's IP for spam / audit purposes
  const headersList = await headers();
  const clientIp = getClientIdentifier(headersList);
  const ipAddress = clientIp === 'unknown' ? null : clientIp;

  // 5 submissions per 10 minutes per IP
  const limited = await rateLimit(`contact:${clientIp}`, { limit: 5, windowSeconds: 600 });
  if (!limited.success) {
    return { error: 'Too many messages. Please try again later.' };
  }

  // Captcha (only when Turnstile keys are set). After the rate limit, so a flood does not become calls to Cloudflare.
  if (turnstileSiteKey() && !(await verifyTurnstile(captchaToken, ipAddress))) {
    return { error: 'Please confirm you are not a robot and try again.' };
  }

  try {
    // Persist the submission before attempting to send email
    await prisma.contactSubmission.create({
      data: {
        fullName,
        email,
        phoneNumber: phoneNumber ?? null,
        message,
        ipAddress,
      },
    });

    // Send email notification to admin (non-blocking — failure returns success
    // so the user isn't penalised for a transient SMTP error)
    try {
      const adminEmailSetting = await prisma.setting.findUnique({
        where: { key: 'email' },
      });
      const toEmail = adminEmailSetting?.value || appConfig.emailFrom;

      if (toEmail) {
        await new EmailService().sendEmail({
          type: 'contact_form',
          recipients: [toEmail],
          replyTo: email,
          data: { fullName, email, phoneNumber, message },
        });
      }
    } catch (emailError) {
      console.error('Failed to send contact notification email:', emailError);
    }

    return { success: true };
  } catch (error) {
    console.error('Error submitting contact form:', error);
    return { error: 'Failed to send your message. Please try again later.' };
  }
}
