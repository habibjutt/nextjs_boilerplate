import { createHmac, timingSafeEqual } from "node:crypto";
import { appConfig } from "../config";

// Signed unsubscribe links: the token is an HMAC of the user id, so a link cannot be guessed or reused for another user.
const sign = (userId: string) => createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(`unsubscribe:${userId}`).digest("base64url");

export function unsubscribeUrl(userId: string): string {
  return `${appConfig.url}/unsubscribe?u=${encodeURIComponent(userId)}&t=${sign(userId)}`;
}

export function verifyUnsubscribe(userId: string, token: string): boolean {
  const a = Buffer.from(sign(userId));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
