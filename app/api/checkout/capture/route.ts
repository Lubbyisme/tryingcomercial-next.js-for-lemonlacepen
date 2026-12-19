import { NextResponse } from "next/server";
import {
  getDb,
  skuOf,
  type D1Like,
  type D1Statement,
} from "@/lib/inventory";

/** PayPal 付款成功后回调；用条件更新抢占订单，只有首次完成时扣减库存。 */
const PAYPAL_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

type OrderItem = {
  sku?: string;
  category?: string;
  slug?: string;
  qty?: number;
};

type ClaimResult =
  | { outcome: "paid" | "already_paid" | "processing" | "missing" }
  | { outcome: "error"; error: unknown };

async function claimAndFulfill(orderId: string): Promise<ClaimResult> {
  const db = getDb();
  if (!db) return { outcome: "missing" };

  try {
    const row = await db
      .prepare("SELECT id, items, status FROM orders WHERE paypal_order_id = ?")
      .bind(orderId)
      .first<{ id: string; items: string | null; status: string }>();

    if (!row) return { outcome: "missing" };
    if (row.status === "paid") return { outcome: "already_paid" };
    if (row.status === "processing") return { outcome: "processing" };

    // 原子抢占：并发 capture/重试中只有一个请求能把 pending/fulfillment_error 改为 processing。
    const claim = await db
      .prepare(
        `UPDATE orders
           SET status = 'processing',
               paid_at = COALESCE(paid_at, datetime('now'))
         WHERE id = ?
           AND status NOT IN ('paid', 'processing')`
      )
      .bind(row.id)
      .run();

    const claimResult = claim as { meta?: { changes?: number } } | undefined;
    if ((claimResult?.meta?.changes ?? 0) === 0) {
      return { outcome: "processing" };
    }

    let items: OrderItem[] = [];
    try {
      items = JSON.parse(row.items ?? "[]") as OrderItem[];
    } catch {
      items = [];
    }

    const statements: D1Statement[] = items
      .map((item) => {
        const sku =
          item.sku ||
          (item.category && item.slug ? skuOf(item.category, item.slug) : "");
        const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
        return { sku, qty };
      })
      .filter((item) => item.sku)
      .map((item) =>
        db
          .prepare(
            `UPDATE inventory
                SET on_hand = MAX(0, on_hand - ?),
                    updated_at = datetime('now')
              WHERE sku = ?`
          )
          .bind(item.qty, item.sku)
      );

    statements.push(
      db
        .prepare(
          "UPDATE orders SET status = 'paid' WHERE id = ? AND status = 'processing'"
        )
        .bind(row.id)
    );

    await db.batch(statements);
    return { outcome: "paid" };
  } catch (error) {
    console.error("[capture] fulfillment failed", error);
    try {
      await markFulfillmentError(db, orderId);
    } catch (markError) {
      console.error("[capture] failed to mark fulfillment_error", markError);
    }
    return { outcome: "error", error };
  }
}

async function markFulfillmentError(db: D1Like, orderId: string) {
  await db
    .prepare(
      `UPDATE orders
          SET status = 'fulfillment_error'
        WHERE paypal_order_id = ?
          AND status = 'processing'`
    )
    .bind(orderId)
    .run();
}

async function getPayPalOrderStatus(
  accessToken: string,
  orderId: string
): Promise<string | null> {
  try {
    const response = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { status?: string };
    return data.status ?? null;
  } catch {
    return null;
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

    const result = (await captureResponse.json().catch(() => ({}))) as {
      id?: string;
      status?: string;
      details?: { issue?: string }[];
    };

    const alreadyCaptured =
      !captureResponse.ok &&
      result.details?.some((detail) => detail.issue === "ORDER_ALREADY_CAPTURED");

    if (!captureResponse.ok && !alreadyCaptured) {
      return NextResponse.json({ error: "capture_failed" }, { status: 502 });
    }

    // 已捕获订单的重复回调/刷新：向 PayPal 核对最终状态，不能仅凭 422 就发货。
    let payPalStatus = result.status;
    if (alreadyCaptured || !payPalStatus) {
      payPalStatus =
        (await getPayPalOrderStatus(accessToken, result.id ?? orderId)) ??
        undefined;
    }

    if (payPalStatus && payPalStatus !== "COMPLETED") {
      // eCheck / 待处理等状态不扣库存；等待 PayPal Webhook 或后续 capture 确认。
      return NextResponse.json({
        ok: true,
        status: payPalStatus,
        fulfillment: "pending_payment",
      });
    }

    const claim = await claimAndFulfill(result.id ?? orderId);

    if (claim.outcome === "error") {
      return NextResponse.json(
        {
          ok: false,
          status: "COMPLETED",
          fulfillment: "error",
          message:
            "Payment was captured, but order fulfillment needs reconciliation.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: "COMPLETED",
      fulfillment: claim.outcome,
      orderId: result.id ?? orderId,
    });
  } catch {
    return NextResponse.json({ error: "paypal_unreachable" }, { status: 502 });
  }
}
