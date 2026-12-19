import { NextResponse } from "next/server";
import {
  consumeReservationsStatement,
  ensureInventorySchema,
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
  | { outcome: "paid" | "already_paid" | "processing" | "missing" | "rejected" }
  | { outcome: "error"; error: unknown };

type BatchEntry = {
  results?: unknown[];
  meta?: { changes?: number };
};

function statementAffected(entry: unknown): boolean {
  const result = entry as BatchEntry | undefined;
  return (
    (result?.results?.length ?? 0) > 0 ||
    Number(result?.meta?.changes ?? 0) > 0
  );
}

async function claimAndFulfill(orderId: string): Promise<ClaimResult> {
  const db = getDb();
  if (!db) return { outcome: "missing" };

  try {
    await ensureInventorySchema(db);
    const row = await db
      .prepare("SELECT id, items, status FROM orders WHERE paypal_order_id = ?")
      .bind(orderId)
      .first<{ id: string; items: string | null; status: string }>();

    if (!row) return { outcome: "missing" };
    if (row.status === "paid") return { outcome: "already_paid" };
    if (row.status === "processing") return { outcome: "processing" };
    // 只允许正常 pending 或之前履约失败、等待重试/对账的订单进入扣款。
    // stock_failed / payment_* 等终态不能被延迟到达的 capture 复活。
    if (row.status !== "pending" && row.status !== "fulfillment_error") {
      return { outcome: "rejected" };
    }

    // 原子抢占：并发 capture/重试中只有一个请求能把 pending/fulfillment_error 改为 processing。
    const claim = await db
      .prepare(
        `UPDATE orders
           SET status = 'processing',
               paid_at = COALESCE(paid_at, datetime('now'))
         WHERE id = ?
           AND status IN ('pending', 'fulfillment_error')
         RETURNING id`
      )
      .bind(row.id)
      .run();

    if (!statementAffected(claim)) {
      return { outcome: "processing" };
    }

    let items: OrderItem[] = [];
    try {
      items = JSON.parse(row.items ?? "[]") as OrderItem[];
    } catch {
      items = [];
    }

    const lines = items
      .map((item) => {
        const sku =
          item.sku ||
          (item.category && item.slug ? skuOf(item.category, item.slug) : "");
        const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
        return { sku, qty };
      })
      .filter((item) => item.sku);

    // 条件扣减：库存不足时该 SKU 命中 0 行（不会把负数钳成 0 掩盖超卖）。
    const stockStatements: D1Statement[] = lines.map((item) =>
      db
        .prepare(
          `UPDATE inventory
              SET on_hand = on_hand - ?,
                  updated_at = datetime('now')
            WHERE sku = ?
              AND on_hand >= ?
            RETURNING sku`
        )
        .bind(item.qty, item.sku, item.qty)
    );

    const paidStatement = db
      .prepare(
        `UPDATE orders
            SET status = 'paid'
          WHERE id = ? AND status = 'processing'
          RETURNING id`
      )
      .bind(row.id);

    // 扣库存、核销预留、订单置 paid 必须在同一个 D1 batch 事务中提交，
    // 避免“库存已扣但订单未 paid”后重试再次扣款。
    const ledgerStatements: D1Statement[] = [
      ...stockStatements,
      consumeReservationsStatement(db, row.id),
      paidStatement,
    ];

    const batchResults = await db.batch(ledgerStatements);
    const stockResults = batchResults.slice(0, stockStatements.length);
    const paidResult = batchResults[batchResults.length - 1];
    const failedIndexes = stockResults
      .map((result, index) => (statementAffected(result) ? -1 : index))
      .filter((index) => index >= 0);
    const paidSucceeded = statementAffected(paidResult);

    if (failedIndexes.length > 0 || !paidSucceeded) {
      // D1 batch 中单条 UPDATE 命中 0 行不会抛错或回滚其他语句。
      // 对已成功扣减的 SKU 做补偿回库，把订单转入人工对账；PayPal 款项已捕获，不能静默标 paid。
      const compensation = lines
        .map((line, index) => ({ line, index }))
        .filter(({ index }) => !failedIndexes.includes(index))
        .map(({ line }) =>
          db
            .prepare(
              `UPDATE inventory
                  SET on_hand = on_hand + ?, updated_at = datetime('now')
                WHERE sku = ?`
            )
            .bind(line.qty, line.sku)
        );
      compensation.push(
        db
          .prepare(
            `UPDATE stock_reservations
                SET status = 'released', updated_at = datetime('now')
              WHERE order_id = ? AND status IN ('held', 'consumed')`
          )
          .bind(row.id)
      );
      await db.batch(compensation).catch((error) => {
        console.error("[capture] stock compensation failed", row.id, error);
      });
      await markFulfillmentError(db, orderId);
      return {
        outcome: "error",
        error: new Error(
          failedIndexes.length > 0
            ? "insufficient_stock_at_capture"
            : "order_paid_update_failed"
        ),
      };
    }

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

    if (claim.outcome === "rejected") {
      return NextResponse.json(
        {
          ok: false,
          status: "COMPLETED",
          fulfillment: "rejected",
          message: "This order is no longer eligible for inventory fulfillment.",
        },
        { status: 409 }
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
