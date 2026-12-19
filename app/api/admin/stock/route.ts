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
  onHand?: number | string | null;
  lowStockAt?: number | string | null;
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

  if (!sku || !sku.includes("/")) {
    return NextResponse.json({ error: "invalid_sku" }, { status: 400 });
  }

  // 库存盘点必须显式提交非负整数；空串/null/NaN 不能静默默认成 0 并覆盖现有库存。
  const rawOnHand = payload.onHand;
  const onHand =
    typeof rawOnHand === "number"
      ? rawOnHand
      : typeof rawOnHand === "string" && rawOnHand.trim() !== ""
        ? Number(rawOnHand)
        : Number.NaN;

  if (!Number.isInteger(onHand) || onHand < 0 || onHand > 1_000_000) {
    return NextResponse.json(
      { error: "invalid_on_hand", message: "onHand 必须是 0–1,000,000 的整数。" },
      { status: 400 }
    );
  }

  const rawThreshold = payload.lowStockAt;
  let lowStockAt = 3;
  if (rawThreshold !== undefined && rawThreshold !== null && rawThreshold !== "") {
    lowStockAt = Number(rawThreshold);
    if (!Number.isInteger(lowStockAt) || lowStockAt < 0 || lowStockAt > 10_000) {
      return NextResponse.json(
        { error: "invalid_low_stock_at", message: "预警阈值必须是 0–10,000 的整数。" },
        { status: 400 }
      );
    }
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
