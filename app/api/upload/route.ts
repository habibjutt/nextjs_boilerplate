import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/permissions";
import { rateLimit } from "@/lib/security/rate-limiter";
import { MAX_UPLOAD_BYTES, deleteAvatar, putObject, sniffImage, storageEnabled } from "@/lib/storage";

export const dynamic = "force-dynamic";

// POST multipart: file + kind ("avatar" = the user's own profile picture, "blog" = images for blog posts).
export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!storageEnabled()) return NextResponse.json({ error: "Image storage is not configured" }, { status: 503 });

    const userId = session.user.id;
    const form = await request.formData();
    const kind = form.get("kind");
    if (kind !== "avatar" && kind !== "blog") return NextResponse.json({ error: "Invalid upload type" }, { status: 400 });

    // Blog images are for editors only, so open sign-ups cannot fill the bucket
    if (kind === "blog" && !(await hasPermission(userId, "blog", "create")) && !(await hasPermission(userId, "blog", "update"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const limited = await rateLimit(`upload:${userId}`, { limit: 30, windowSeconds: 60 });
    if (!limited.success) return NextResponse.json({ error: "Too many uploads, try again in a minute" }, { status: 429 });

    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "Image is larger than 4 MB" }, { status: 413 });

    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) return NextResponse.json({ error: "Use a JPEG, PNG or WebP image" }, { status: 415 });

    const key = `${kind === "avatar" ? "avatars" : "blog"}/${userId}/${randomUUID()}.${type.ext}`;
    const url = await putObject(key, bytes, type.mime);

    if (kind === "avatar") {
      const old = await prisma.user.findUnique({ where: { id: userId }, select: { image: true } });
      await prisma.user.update({ where: { id: userId }, data: { image: url } });
      await deleteAvatar(old?.image, userId);
    }

    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
