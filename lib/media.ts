import { getCloudflareContext } from "@opennextjs/cloudflare";

export type R2ObjectLike = {
  body: ReadableStream | ArrayBuffer | Uint8Array | string;
  httpMetadata?: { contentType?: string };
};

export type R2BucketLike = {
  put: (
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string } }
  ) => Promise<unknown>;
  get: (key: string) => Promise<R2ObjectLike | null>;
};

export function getMediaBucket(): R2BucketLike | undefined {
  try {
    const { env } = getCloudflareContext();
    return (env as unknown as Record<string, unknown>).MEDIA as
      | R2BucketLike
      | undefined;
  } catch {
    return undefined;
  }
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function safeMediaKey(key: string): boolean {
  if (!key || key.length > 300) return false;
  if (key.includes("..") || key.includes("//") || key.startsWith("/")) return false;
  return /^[A-Za-z0-9/_.-]+$/.test(key);
}
