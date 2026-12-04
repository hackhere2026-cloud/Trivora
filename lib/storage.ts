import { S3Client } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { randomBytes } from "node:crypto";
import { ApiError } from "./auth";
const types: Record<string, { ext: string; max: number }> = {
  "application/pdf": { ext: "pdf", max: 10 * 1024 * 1024 },
  "image/png": { ext: "png", max: 5 * 1024 * 1024 },
  "image/jpeg": { ext: "jpg", max: 5 * 1024 * 1024 },
  "image/webp": { ext: "webp", max: 5 * 1024 * 1024 },
};
export async function uploadForm(userId: string, type: string, size: number) {
  const rule = types[type];
  if (!rule || size < 1 || size > rule.max)
    throw new ApiError(
      400,
      "Use a PDF up to 10 MB or a PNG, JPEG, or WebP image up to 5 MB.",
    );
  if (
    !process.env.S3_BUCKET ||
    !process.env.S3_ACCESS_KEY_ID ||
    !process.env.S3_SECRET_ACCESS_KEY ||
    !process.env.S3_PUBLIC_URL
  )
    throw new ApiError(
      503,
      "File uploads are not configured. You can paste a secure file link instead.",
    );
  const client = new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
  });
  const key = `projects/${userId}/${randomBytes(20).toString("hex")}.${rule.ext}`;
  const post = await createPresignedPost(client, {
    Bucket: process.env.S3_BUCKET,
    Key: key,
    Expires: 120,
    Fields: { "Content-Type": type, "Content-Disposition": "attachment" },
    Conditions: [
      ["content-length-range", 1, rule.max],
      ["eq", "$Content-Type", type],
      ["eq", "$Content-Disposition", "attachment"],
    ],
  });
  return {
    ...post,
    fileUrl: process.env.S3_PUBLIC_URL.replace(/\/$/, "") + "/" + key,
  };
}
