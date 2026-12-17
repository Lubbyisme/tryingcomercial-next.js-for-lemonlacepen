import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { getDb } from "@/lib/inventory";

const CONDITIONS = new Set(["resale", "repack", "writeoff"]);

type ReturnPayload = {
  orderId?: string;
  sku?: string;
  qty?: number;
  condition?: string;
  note?: string;
};

/** 后台：登记退货。可再售或需换包装的回库，报废只记录不回库 */
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
  }

  let payload: ReturnPayload = {};
  try {
    payload = (await request.json()) as ReturnPayload;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const orderId = (payload.orderId ?? "").trim();
  const sku = (payload.sku ?? "").trim();
  const qty = Math.max(1, Math.min(100, Math.floor(Number(payload.qty) || 1)));
  const condition = (payload.condition ?? "").trim();
  const note = (payload.note ?? "").slice(0, 300);

  if (!orderId || !sku || !sku.includes("/")) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (!CONDITIONS.has(condition)) {
    return NextResponse.json({ error: "invalid_condition" }, { status: 400 });
  }

  const restocked = condition === "writeoff" ? 0 : 1;

  const insert = db
    .prepare(
      "INSERT INTO returns (order_id, sku, qty, condition, restocked, note) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(orderId, sku, qty, condition, restocked, note);

  if (!restocked) {
    await insert.run();
    return NextResponse.json({ ok: true, restocked: false });
  }

  const restock = db
    .prepare(
      `INSERT INTO inventory (sku, on_hand, low_stock_at, updated_at)
       VALUES (?, ?, 3, datetime('now'))
       ON CONFLICT(sku) DO UPDATE SET
         on_hand = on_hand + excluded.on_hand,
         updated_at = datetime('now')`
    )
    .bind(sku, qty);

  await db.batch([insert, restock]);

  return NextResponse.json({ ok: true, restocked: true });
}
