// Run: npx tsx tests/storage.check.ts   (no S3 needed)
import assert from "node:assert/strict";
import { S3Client } from "@aws-sdk/client-s3";
import { deleteAvatar, publicBaseUrl, sniffImage } from "@/lib/storage";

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

// Only the user's own file is deleted. Everything else is a silent no-op, never a throw
const deleted: string[] = [];
S3Client.prototype.send = (async (command: { input: { Key: string } }) => void deleted.push(command.input.Key)) as never;
const cdn = "https://cdn.example.com";
(async () => {
  await deleteAvatar(`${cdn}/avatars/me/a-1.png`, "me"); // storage is off: no call
  Object.assign(process.env, { S3_ACCESS_KEY_ID: "x", S3_SECRET_ACCESS_KEY: "x" });
  const kept = [`${cdn}/avatars/other/a.png`, `${cdn}/avatars/me/../other/a.png`, `${cdn}/blog/me/a.png`, "https://lh3.googleusercontent.com/a/photo", null];
  for (const url of kept) await deleteAvatar(url, "me");
  assert.deepEqual(deleted, []);
  await deleteAvatar(`${cdn}/avatars/me/a-1.png`, "me");
  assert.deepEqual(deleted, ["avatars/me/a-1.png"]);
  console.log("storage checks ok");
})();
