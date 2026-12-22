// Browser only. Resizes an image on the device, uploads it to /api/upload and returns its public URL.
// "featured" crops to 1200x630 (social sharing size), "inline" only shrinks to at most 1600px wide,
// "avatar" crops a 512x512 square and also saves it as the user's profile picture.
export type UploadMode = "featured" | "inline" | "avatar";

export class UploadError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

export async function uploadImage(file: File, mode: UploadMode = "inline"): Promise<string> {
  const bitmap = await createImageBitmap(file);

  let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height, w: number, h: number;
  if (mode === "inline") {
    const scale = Math.min(1, 1600 / bitmap.width);
    w = Math.round(bitmap.width * scale);
    h = Math.round(bitmap.height * scale);
  } else {
    [w, h] = mode === "avatar" ? [512, 512] : [1200, 630];
    const scale = Math.max(w / bitmap.width, h / bitmap.height);
    sw = w / scale;
    sh = h / scale;
    sx = (bitmap.width - sw) / 2;
    sy = (bitmap.height - sh) / 2;
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h);

  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  let blob = await toBlob("image/webp");
  // Older Safari cannot encode WebP and returns PNG instead; JPEG is much smaller.
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
  if (!blob) throw new UploadError("Could not process the image");

  const form = new FormData();
  form.append("file", blob, "image");
  form.append("kind", mode === "avatar" ? "avatar" : "blog");
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new UploadError(data.error || "Upload failed", res.status);
  return data.url as string;
}

/** Opens the file picker and resolves with the chosen image (null if cancelled). */
export function pickImage(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
