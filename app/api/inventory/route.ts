import { NextResponse } from "next/server";
import { availabilityFor, getDb } from "@/lib/inventory";

/** 公开接口：读取商品的可售库存，供商品页显示 */
export async function GET(request: Request) {
  const skus = (new URL(request.url).searchParams.get("skus") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const db = getDb();
  if (!db || skus.length === 0) {
    return NextResponse.json(
      { stock: {} },
      { headers: { "cache-control": "no-store" } }
    );
  }

  try {
    const stock = await availabilityFor(db, skus);
    return NextResponse.json(
      { stock },
      { headers: { "cache-control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { stock: {} },
      { headers: { "cache-control": "no-store" } }
    );
  }
}
