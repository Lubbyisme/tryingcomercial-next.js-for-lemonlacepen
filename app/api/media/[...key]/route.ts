import { NextResponse } from "next/server";
import { getMediaBucket, safeMediaKey } from "@/lib/media";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ key?: string[] }> };

export async function GET(_request: Request, context: RouteContext) {
  const { key: segments } = await context.params;
  const key = (segments ?? []).map(decodeURIComponent).join("/");

  if (!safeMediaKey(key)) {
    return new NextResponse("Bad request", { status: 400 });
  }

  const bucket = getMediaBucket();
  if (!bucket) {
    return new NextResponse("Media storage is not configured", { status: 503 });
  }

  try {
    const object = await bucket.get(key);
    if (!object) return new NextResponse("Not found", { status: 404 });

    return new NextResponse(object.body as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("[media] read failed", error);
    return new NextResponse("Media read failed", { status: 502 });
  }
}
