import nodemailer, { type Transporter } from "nodemailer";
import { appConfig } from "./config";

// Pluggable email transport, chosen from the environment:
//   EMAIL_PROVIDER=smtp    -> nodemailer (SMTP_HOST/PORT/USER/PASSWORD/SECURE)
//   EMAIL_PROVIDER=resend  -> Resend REST API (RESEND_API_KEY)
//   EMAIL_PROVIDER=none    -> nothing is sent (a warning is logged once)
// When EMAIL_PROVIDER is unset it is inferred: RESEND_API_KEY -> resend, SMTP_HOST -> smtp, else none.

export type EmailProviderName = "smtp" | "resend" | "none";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export function getEmailProviderName(): EmailProviderName {
  const explicit = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (explicit === "smtp" || explicit === "resend" || explicit === "none") return explicit;
  if (explicit) console.warn(`[email] Unknown EMAIL_PROVIDER "${explicit}", falling back to auto-detect`);
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SMTP_HOST) return "smtp";
  return "none";
}

let smtpTransport: Transporter | undefined;
let warnedNone = false;

function getSmtpTransport(): Transporter {
  smtpTransport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true",
    // Local catch-all servers (Mailpit/MailHog) have no credentials
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  return smtpTransport;
}

export async function sendMail(mail: OutgoingEmail): Promise<void> {
  const provider = getEmailProviderName();
  const from = appConfig.emailFrom;

  if (provider === "none") {
    if (!warnedNone) {
      warnedNone = true;
      console.warn("[email] No email provider configured (EMAIL_PROVIDER / SMTP_HOST / RESEND_API_KEY): emails are NOT sent.");
    }
    return;
  }
  if (!from) throw new Error("EMAIL_FROM is not set");

  if (provider === "resend") {
    if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [mail.to],
        subject: mail.subject,
        html: mail.html,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        ...(mail.headers ? { headers: mail.headers } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Resend error ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return;
  }

  await getSmtpTransport().sendMail({ from, ...mail });
}
