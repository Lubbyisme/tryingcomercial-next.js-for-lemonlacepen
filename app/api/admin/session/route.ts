import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { getDb } from "@/lib/inventory";
import { getMediaBucket } from "@/lib/media";

export const dynamic = "force-dynamic";

/** 只返回服务与环境变量是否已配置的布尔状态，不返回任何密钥。 */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    config: {
      database: Boolean(getDb()),
      media: Boolean(getMediaBucket()),
      taxjar: Boolean(process.env.TAXJAR_API_KEY),
      paypal: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_SECRET),
      siteUrl: Boolean(process.env.NEXT_PUBLIC_SITE_URL),
    },
  });
}
