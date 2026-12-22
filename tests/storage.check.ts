// Run: npx tsx tests/storage.check.ts   (no S3 needed)
import assert from "node:assert/strict";
import { deleteByUrl, publicBaseUrl, sniffImage } from "@/lib/storage";

assert.equal(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime, "image/jpeg");
assert.equal(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))?.ext, "png");
assert.equal(sniffImage(new TextEncoder().encode("RIFF....WEBP"))?.mime, "image/webp");
assert.equal(sniffImage(new TextEncoder().encode("<svg xmlns=...")), null); // SVG is refused
assert.equal(sniffImage(new TextEncoder().encode("GIF89a")), null);

Object.assign(process.env, { S3_BUCKET: "b", S3_REGION: "eu-west-1", S3_ENDPOINT: "", S3_PUBLIC_URL: "" });
assert.equal(publicBaseUrl(), "https://b.s3.eu-west-1.amazonaws.com");
process.env.S3_ENDPOINT = "http://localhost:9000/";
assert.equal(publicBaseUrl(), "http://localhost:9000/b");
process.env.S3_PUBLIC_URL = "https://cdn.example.com/";
assert.equal(publicBaseUrl(), "https://cdn.example.com");

// Disabled storage or a foreign URL must be a silent no-op, never a throw
Promise.all([deleteByUrl("https://lh3.googleusercontent.com/a/photo"), deleteByUrl(null)]).then(() =>
  console.log("storage checks ok")
);
