import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  getMediaBucket,
} from "@/lib/media";

export const dynamic = "force-dynamic";

function randomSuffix() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const bucket = getMediaBucket();
  if (!bucket) {
    return NextResponse.json(
      {
        error: "storage_not_configured",
        message:
          "图片存储尚未配置：请在 Cloudflare 创建 R2 bucket，并在 wrangler.jsonc 绑定 MEDIA。",
      },
      { status: 503 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalid_form" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file_required" }, { status: 400 });
  }

  const extension = ALLOWED_IMAGE_TYPES[file.type];
  if (!extension) {
    return NextResponse.json(
      { error: "unsupported_type", message: "仅支持 JPG、PNG 或 WebP 图片。" },
      { status: 415 }
    );
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: "empty_file" }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "file_too_large", message: "单张图片不能超过 5 MB。" },
      { status: 413 }
    );
  }

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const key = `products/${year}/${month}/${randomSuffix()}.${extension}`;

  try {
    const buffer = await file.arrayBuffer();
    await bucket.put(key, buffer, {
      httpMetadata: { contentType: file.type },
    });

    return NextResponse.json({
      ok: true,
      key,
      url: `/api/media/${key}`,
      alt: file.name.replace(/\.[^.]+$/, "").slice(0, 160),
    });
  } catch (error) {
    console.error("[admin media] upload failed", error);
    return NextResponse.json({ error: "upload_failed" }, { status: 502 });
  }
}
