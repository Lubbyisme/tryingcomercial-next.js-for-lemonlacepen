import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { getDb, loadStock } from "@/lib/inventory";

/** 后台：库存列表 + 最近订单 + 最近退货 */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
  }

  const stock = await loadStock(db);
  const orders = await db
    .prepare(
      "SELECT id, email, total, currency, status, datetime(created_at, '+8 hours') AS created_at FROM orders ORDER BY created_at DESC LIMIT 30"
    )
    .all();
  const returns = await db
    .prepare(
      "SELECT id, order_id, sku, qty, condition, restocked, datetime(created_at, '+8 hours') AS created_at FROM returns ORDER BY created_at DESC LIMIT 30"
    )
    .all();

  return NextResponse.json({
    stock,
    orders: orders.results ?? [],
    returns: returns.results ?? [],
  });
}

type UpdatePayload = {
  sku?: string;
  onHand?: number;
  lowStockAt?: number;
};

/** 后台：设置某个 SKU 的在库数量与预警阈值 */
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
  }

  let payload: UpdatePayload = {};
  try {
    payload = (await request.json()) as UpdatePayload;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const sku = (payload.sku ?? "").trim();
  const onHand = Math.max(0, Math.min(100000, Math.floor(Number(payload.onHand) || 0)));
  const lowStockAt = Math.max(0, Math.min(1000, Math.floor(Number(payload.lowStockAt ?? 3) || 0)));

  if (!sku || !sku.includes("/")) {
    return NextResponse.json({ error: "invalid_sku" }, { status: 400 });
  }

  await db
    .prepare(
      `INSERT INTO inventory (sku, on_hand, low_stock_at, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(sku) DO UPDATE SET
         on_hand = excluded.on_hand,
         low_stock_at = excluded.low_stock_at,
         updated_at = datetime('now')`
    )
    .bind(sku, onHand, lowStockAt)
    .run();

  return NextResponse.json({ ok: true, sku, onHand, lowStockAt });
}
