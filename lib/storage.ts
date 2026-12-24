// S3-compatible object storage (AWS S3, Cloudflare R2, MinIO, Backblaze, ...). Configured only through .env, see S3_* in .env.example.
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // stays under Vercel's 4.5 MB request limit

export const storageEnabled = () =>
  Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);

let client: S3Client | undefined;
const s3 = () =>
  (client ??= new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT), // MinIO and most self-hosted S3 need path style
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  }));

/** Base URL the browser reads objects from. S3_PUBLIC_URL (CDN or custom domain) wins over the bucket URL. */
export function publicBaseUrl(): string {
  const { S3_PUBLIC_URL, S3_ENDPOINT, S3_BUCKET, S3_REGION } = process.env;
  if (S3_PUBLIC_URL) return S3_PUBLIC_URL.replace(/\/+$/, "");
  if (S3_ENDPOINT) return `${S3_ENDPOINT.replace(/\/+$/, "")}/${S3_BUCKET}`;
  return `https://${S3_BUCKET}.s3.${S3_REGION || "us-east-1"}.amazonaws.com`;
}

/** Real image type from the first bytes, never from the browser's Content-Type. No SVG (it can carry scripts). */
export function sniffImage(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  const tag = (from: number) => String.fromCharCode(b[from], b[from + 1], b[from + 2], b[from + 3]);
  if (tag(0) === "RIFF" && tag(8) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

/** Uploads one object and returns its public URL. */
export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<string> {
  await s3().send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable", // keys are random, so a file never changes
    })
  );
  return `${publicBaseUrl()}/${key}`;
}

/**
 * Deletes a profile picture by its public URL. Users can set any URL as their picture, so only a file that this
 * user uploaded is deleted: never the file of someone else, a blog image or an external picture. Never throws.
 */
export async function deleteAvatar(url: string | null | undefined, userId: string): Promise<void> {
  if (!url || !storageEnabled()) return;
  const folder = `avatars/${userId}/`;
  const prefix = `${publicBaseUrl()}/${folder}`;
  if (!url.startsWith(prefix)) return;
  const file = url.slice(prefix.length);
  if (!/^[\w-]+\.\w+$/.test(file)) return; // a plain file name, no "../"
  await s3()
    .send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: folder + file }))
    .catch((e) => console.error("[Storage] Could not delete", e));
}
