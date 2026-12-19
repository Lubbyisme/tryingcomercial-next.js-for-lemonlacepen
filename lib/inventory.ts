import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * 库存计算：可售 = 在库 − 15 分钟内未付款订单占用。
 * 不需要定时任务：超过 15 分钟的 pending 订单在查询时被自然排除，库存自动回补。
 */

export const HOLD_MINUTES = 15;

export type D1Statement = {
  bind: (...values: unknown[]) => D1Statement;
  first: <T = unknown>() => Promise<T | null>;
  all: <T = unknown>() => Promise<{ results?: T[] }>;
  run: () => Promise<unknown>;
};

export type D1Like = {
  prepare: (sql: string) => D1Statement;
  batch: (statements: D1Statement[]) => Promise<unknown[]>;
};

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
type PendingRow = { items: string | null };

type OrderItem = {
  sku?: string;
  slug?: string;
  category?: string;
  qty?: number;
};

export async function loadStock(db: D1Like): Promise<StockSnapshot[]> {
  const inventory = await db
    .prepare("SELECT sku, on_hand, low_stock_at FROM inventory ORDER BY sku")
    .all<InventoryRow>();

  const pending = await db
    .prepare(
      "SELECT items FROM orders WHERE status = 'pending' AND created_at >= datetime('now', ?)"
    )
    .bind(`-${HOLD_MINUTES} minutes`)
    .all<PendingRow>();

  const held: Record<string, number> = {};
  for (const row of pending.results ?? []) {
    if (!row.items) continue;
    try {
      const items = JSON.parse(row.items) as OrderItem[];
      for (const item of items) {
        const key =
          typeof item.sku === "string" && item.sku
            ? item.sku
            : item.category && item.slug
              ? skuOf(item.category, item.slug)
              : "";
        if (!key) continue;
        held[key] = (held[key] ?? 0) + (Number(item.qty) || 0);
      }
    } catch {
      // 忽略格式损坏的历史数据
    }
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
