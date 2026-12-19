import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * 库存计算与原子预留：
 * 可售 = 在库 - 有效 stock_reservations（15 分钟未支付订单占用）。
 * 预留按 (order_id, sku) 幂等；超过 expires_at 后自动排除，无需定时任务。
 */

export const HOLD_MINUTES = 15;

export type D1RunMeta = { changes?: number; last_row_id?: number };
export type D1RunResult = {
  success?: boolean;
  meta?: D1RunMeta;
};

export type D1Statement = {
  bind: (...values: unknown[]) => D1Statement;
  first: <T = unknown>() => Promise<T | null>;
  all: <T = unknown>() => Promise<{ results?: T[] }>;
  run: <T = unknown>() => Promise<T>;
};

export type D1Like = {
  prepare: (sql: string) => D1Statement;
  batch: (statements: D1Statement[]) => Promise<unknown[]>;
};

let inventorySchemaPromise: Promise<void> | undefined;

const INVENTORY_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS stock_reservations (
  order_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  status TEXT NOT NULL DEFAULT 'held',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (order_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_stock_reservations_active
  ON stock_reservations(sku, status, expires_at);

CREATE TABLE IF NOT EXISTS admin_sessions (
  jti TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT,
  ip_hash TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires
  ON admin_sessions(expires_at);
`;

export async function ensureInventorySchema(db: D1Like): Promise<void> {
  if (!inventorySchemaPromise) {
    inventorySchemaPromise = (async () => {
      const statements = INVENTORY_SCHEMA_SQL.split(";")
        .map((statement) => statement.trim())
        .filter(Boolean);
      for (const statement of statements) {
        await db.prepare(statement).run();
      }
    })().catch((error) => {
      inventorySchemaPromise = undefined;
      throw error;
    });
  }
  await inventorySchemaPromise;
}

export function getDb(): D1Like | undefined {
  try {
    const { env } = getCloudflareContext();
    return (env as unknown as Record<string, unknown>).DB as D1Like | undefined;
  } catch {
    return undefined;
  }
}

export const skuOf = (category: string, slug: string) => `${category}/${slug}`;

export type StockSnapshot = {
  sku: string;
  onHand: number;
  held: number;
  available: number;
  lowStockAt: number;
};

type InventoryRow = { sku: string; on_hand: number; low_stock_at: number };
type HeldRow = { sku: string; held: number | null };

export type ReserveLine = { sku: string; qty: number };

export type InsufficientStockItem = ReserveLine & {
  available: number;
};

export type ReserveStockResult =
  | { ok: true }
  | {
      ok: false;
      reason: "insufficient_stock" | "busy" | "error";
      insufficient: InsufficientStockItem[];
    };

const RESERVE_SQL = `
INSERT INTO stock_reservations
  (order_id, sku, qty, status, expires_at, created_at, updated_at)
SELECT ?, ?, ?, 'held', datetime('now', ?), datetime('now'), datetime('now')
WHERE EXISTS (
  SELECT 1
    FROM inventory i
    LEFT JOIN (
      SELECT sku, SUM(qty) AS active_qty
        FROM stock_reservations
       WHERE status = 'held'
         AND expires_at > datetime('now')
       GROUP BY sku
    ) held ON held.sku = i.sku
   WHERE i.sku = ?
     AND i.on_hand - COALESCE(held.active_qty, 0) >= ?
)
ON CONFLICT(order_id, sku) DO UPDATE SET
  qty = excluded.qty,
  status = 'held',
  expires_at = excluded.expires_at,
  updated_at = datetime('now')
`;

function metaChanges(result: unknown): number {
  const run = result as D1RunResult | undefined;
  return Number(run?.meta?.changes ?? 0);
}

function isBusyError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error ?? "");
  return /SQLITE_BUSY|database is locked|busy/i.test(message);
}

/**
 * 按订单逐 SKU 原子占用。条件 INSERT 会在 SQLite 写事务中重新计算有效预留，
 * 因而并发订单不能基于同一份旧库存快照同时通过。若某个 SKU 未占用成功，
 * 释放本订单已写入的预留并返回最新可售数量。
 */
export async function reserveStock(
  db: D1Like,
  orderId: string,
  lines: ReserveLine[]
): Promise<ReserveStockResult> {
  await ensureInventorySchema(db);

  const uniqueLines = new Map<string, number>();
  for (const line of lines) {
    if (!line.sku || line.qty <= 0) continue;
    uniqueLines.set(line.sku, (uniqueLines.get(line.sku) ?? 0) + line.qty);
  }
  const normalized = [...uniqueLines.entries()].map(([sku, qty]) => ({ sku, qty }));
  if (normalized.length === 0) {
    return { ok: false, reason: "error", insufficient: [] };
  }

  const maxAttempts = 3;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      for (const line of normalized) {
        const result = await db
          .prepare(RESERVE_SQL)
          .bind(
            orderId,
            line.sku,
            line.qty,
            `+${HOLD_MINUTES} minutes`,
            line.sku,
            line.qty
          )
          .run();

        // 某些本地/远端 D1 版本的 meta.changes 表现不一致；以预留行的实际状态为准。
        let reserved = metaChanges(result) > 0;
        if (!reserved) {
          const row = await db
            .prepare(
              `SELECT qty FROM stock_reservations
                WHERE order_id = ? AND sku = ? AND status = 'held'`
            )
            .bind(orderId, line.sku)
            .first<{ qty: number }>();
          reserved = Boolean(row && Number(row.qty) > 0);
        }

        if (!reserved) {
          await releaseReservations(db, orderId, "released").catch(() => undefined);
          const availability = await availabilityFor(
            db,
            normalized.map((item) => item.sku)
          );
          return {
            ok: false,
            reason: "insufficient_stock",
            insufficient: normalized.map((item) => ({
              ...item,
              available: availability[item.sku]?.available ?? 0,
            })),
          };
        }
      }
      return { ok: true };
    } catch (error) {
      lastError = error;
      if (!isBusyError(error) || attempt === maxAttempts - 1) break;
      await new Promise((resolve) =>
        setTimeout(resolve, 45 * (attempt + 1) + Math.random() * 60)
      );
    }
  }

  console.error("[inventory] reserveStock failed", lastError);
  await releaseReservations(db, orderId, "released").catch(() => undefined);
  return { ok: false, reason: isBusyError(lastError) ? "busy" : "error", insufficient: [] };
}

/** 释放订单预留；默认标记 released，保留台账用于审计。 */
export async function releaseReservations(
  db: D1Like,
  orderId: string,
  status: "released" | "expired" = "released"
): Promise<void> {
  await ensureInventorySchema(db);
  await db
    .prepare(
      `UPDATE stock_reservations
          SET status = ?, updated_at = datetime('now')
        WHERE order_id = ? AND status = 'held'`
    )
    .bind(status, orderId)
    .run();
}

/** 支付成功后核销预留；库存实际扣减由 capture 同批处理。 */
export function consumeReservationsStatement(db: D1Like, orderId: string): D1Statement {
  return db
    .prepare(
      `UPDATE stock_reservations
          SET status = 'consumed', updated_at = datetime('now')
        WHERE order_id = ? AND status = 'held'`
    )
    .bind(orderId);
}

export async function loadStock(db: D1Like): Promise<StockSnapshot[]> {
  await ensureInventorySchema(db);

  const inventory = await db
    .prepare("SELECT sku, on_hand, low_stock_at FROM inventory ORDER BY sku")
    .all<InventoryRow>();

  const heldResult = await db
    .prepare(
      `SELECT sku, SUM(qty) AS held
         FROM stock_reservations
        WHERE status = 'held'
          AND expires_at > datetime('now')
        GROUP BY sku`
    )
    .all<HeldRow>();

  const held: Record<string, number> = {};
  for (const row of heldResult.results ?? []) {
    held[row.sku] = Number(row.held ?? 0);
  }

  return (inventory.results ?? []).map((row) => {
    const taken = held[row.sku] ?? 0;
    return {
      sku: row.sku,
      onHand: row.on_hand,
      held: taken,
      available: Math.max(0, row.on_hand - taken),
      lowStockAt: row.low_stock_at,
    };
  });
}

/** 只读取指定 SKU 的可售数量，供商品页与下单校验使用 */
export async function availabilityFor(
  db: D1Like,
  skus: string[]
): Promise<Record<string, StockSnapshot>> {
  const all = await loadStock(db);
  const wanted = new Set(skus);
  const picked: Record<string, StockSnapshot> = {};
  for (const row of all) {
    if (wanted.has(row.sku)) picked[row.sku] = row;
  }
  return picked;
}
