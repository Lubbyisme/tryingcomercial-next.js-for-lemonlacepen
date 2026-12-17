import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/** PayPal 付款成功后回调，把订单标记为已收款 */
const PAYPAL_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

type D1Like = {
  prepare: (sql: string) => {
    bind: (...values: unknown[]) => { run: () => Promise<unknown> };
  };
};

function getDb(): D1Like | undefined {
  try {
    const { env } = getCloudflareContext();
    return (env as Record<string, unknown>).DB as D1Like | undefined;
  } catch {
    return undefined;
  }
}

async function markPaid(orderId: string) {
  const db = getDb();
  if (!db) return;
  try {
    await db
      .prepare(
        "UPDATE orders SET status = 'paid', paid_at = datetime('now') WHERE paypal_order_id = ?"
      )
      .bind(orderId)
      .run();
  } catch {
    // 标记失败不影响向用户确认支付结果
  }
}

export async function POST(request: Request) {
  let orderId = "";
  try {
    const body = (await request.json()) as { orderId?: string };
    orderId = body.orderId ?? "";
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  if (!orderId) {
    return NextResponse.json({ error: "missing_order_id" }, { status: 400 });
  }

  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_SECRET;
  if (!clientId || !secret) {
    return NextResponse.json({ error: "payment_not_configured" }, { status: 503 });
  }

  try {
    const auth = Buffer.from(`${clientId}:${secret}`).toString("base64");
    const tokenResponse = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      cache: "no-store",
    });
    if (!tokenResponse.ok) {
      return NextResponse.json({ error: "paypal_auth_failed" }, { status: 502 });
    }
    const { access_token: accessToken } = (await tokenResponse.json()) as {
      access_token: string;
    };

    const captureResponse = await fetch(
      `${PAYPAL_BASE}/v2/checkout/orders/${orderId}/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    const result = (await captureResponse.json()) as {
      id?: string;
      status?: string;
      details?: { issue?: string }[];
    };

    if (!captureResponse.ok) {
      // 已捕获过的订单会返回 422，视为成功以避免重复支付提示
      const alreadyCaptured = result.details?.some(
        (detail) => detail.issue === "ORDER_ALREADY_CAPTURED"
      );
      if (alreadyCaptured) {
        await markPaid(orderId);
        return NextResponse.json({ ok: true, status: "COMPLETED" });
      }
      return NextResponse.json({ error: "capture_failed" }, { status: 502 });
    }

    await markPaid(result.id ?? orderId);

    return NextResponse.json({
      ok: true,
      status: result.status ?? "COMPLETED",
      orderId: result.id ?? orderId,
    });
  } catch {
    return NextResponse.json({ error: "paypal_unreachable" }, { status: 502 });
  }
}
