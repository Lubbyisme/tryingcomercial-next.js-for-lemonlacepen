import type { D1Like, D1Statement } from "@/lib/inventory";

/**
 * 商品/SKU/库存批量写 SQL 构造器。
 * 每个商品的全部语句由路由放进同一个 db.batch，保证原子提交；
 * 分块只用于控制单条 SQL 的占位符和参数数量，不拆分事务。
 */

export type VariantWriteRow = {
  id: string;
  sku: string;
  label: string;
  options: Record<string, string>;
  price: number | null;
  compareAtPrice: number | null;
  checkoutUrl: string | null;
  imageRef: string | null;
  position: number;
  active: boolean;
};

export type InventoryWriteRow = {
  sku: string;
  onHand?: number;
  lowStockAt: number;
};

const VARIANT_COLUMNS = `
  id, product_id, sku, label, options_json, price, compare_at_price,
  checkout_url, image_ref, position, active
`;

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

export type SkuOwnerRow = { sku: string; product_id: string };

/** SKU 唯一校验分批查询，避免 SKU 数接近 100 时超过 D1 单语句绑定参数上限。 */
export async function findSkuOwners(
  db: D1Like,
  skus: string[],
  chunkSize = 90
): Promise<SkuOwnerRow[]> {
  const uniqueSkus = [...new Set(skus.map((sku) => sku.trim()).filter(Boolean))];
  const rows: SkuOwnerRow[] = [];
  for (const group of chunk(uniqueSkus, chunkSize)) {
    const placeholders = group.map(() => "?").join(", ");
    const result = await db
      .prepare(
        `SELECT sku, product_id FROM product_variants
          WHERE sku IN (${placeholders})`
      )
      .bind(...group)
      .all<SkuOwnerRow>();
    rows.push(...(result.results ?? []));
  }
  return rows;
}

export function variantUpsertStatements(
  db: D1Like,
  productId: string,
  rows: VariantWriteRow[],
  // D1 单条语句最多 100 个绑定参数；每行 11 个参数，取 9 行（99 个）。
  chunkSize = 9
): D1Statement[] {
  return chunk(rows, chunkSize).map((group) => {
    const placeholders = group.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
    const params = group.flatMap((row) => [
      row.id,
      productId,
      row.sku,
      row.label,
      JSON.stringify(row.options ?? {}),
      row.price,
      row.compareAtPrice,
      row.checkoutUrl,
      row.imageRef,
      row.position,
      row.active ? 1 : 0,
    ]);

    return db
      .prepare(
        `INSERT INTO product_variants (${VARIANT_COLUMNS})
         VALUES ${placeholders}
         ON CONFLICT(id) DO UPDATE SET
           label = excluded.label,
           options_json = excluded.options_json,
           price = excluded.price,
           compare_at_price = excluded.compare_at_price,
           checkout_url = excluded.checkout_url,
           image_ref = excluded.image_ref,
           position = excluded.position,
           active = excluded.active,
           updated_at = datetime('now')`
      )
      .bind(...params);
  });
}

export function inventoryUpsertStatements(
  db: D1Like,
  rows: InventoryWriteRow[],
  // 每行 3 个参数，取 33 行（99 个）。
  chunkSize = 33
): D1Statement[] {
  const withStock = rows.filter(
    (row): row is Required<Pick<InventoryWriteRow, "onHand">> & InventoryWriteRow =>
      typeof row.onHand === "number"
  );

  return chunk(withStock, chunkSize).map((group) => {
    const placeholders = group.map(() => "(?, ?, ?, datetime('now'))").join(", ");
    const params = group.flatMap((row) => [row.sku, row.onHand, row.lowStockAt]);
    return db
      .prepare(
        `INSERT INTO inventory (sku, on_hand, low_stock_at, updated_at)
         VALUES ${placeholders}
         ON CONFLICT(sku) DO UPDATE SET
           on_hand = excluded.on_hand,
           low_stock_at = excluded.low_stock_at,
           updated_at = datetime('now')`
      )
      .bind(...params);
  });
}

/** 未显式传 onHand 时只确保库存行存在并更新阈值，绝不覆盖现有在库数量。 */
export function inventoryEnsureStatements(
  db: D1Like,
  rows: InventoryWriteRow[],
  // 每行 2 个参数，取 45 行（90 个），为 D1 参数上限留余量。
  chunkSize = 45
): D1Statement[] {
  const withoutStock = rows.filter((row) => typeof row.onHand !== "number");

  return chunk(withoutStock, chunkSize).map((group) => {
    const placeholders = group.map(() => "(?, 0, ?, datetime('now'))").join(", ");
    const params = group.flatMap((row) => [row.sku, row.lowStockAt]);
    return db
      .prepare(
        `INSERT INTO inventory (sku, on_hand, low_stock_at, updated_at)
         VALUES ${placeholders}
         ON CONFLICT(sku) DO UPDATE SET
           low_stock_at = excluded.low_stock_at,
           updated_at = datetime('now')`
      )
      .bind(...params);
  });
}

/**
 * 在 UPSERT 前把该商品的全部变体置为 inactive。
 * 随后批量 UPSERT 会按表单中的 active 值恢复/写入，因此被删除的规格保持停用。
 * 单条语句只有一个参数，不受 SKU 数量和 IN 列表参数上限影响。
 */
export function deactivateAllVariantsStatement(
  db: D1Like,
  productId: string
): D1Statement {
  return db
    .prepare(
      `UPDATE product_variants
          SET active = 0, updated_at = datetime('now')
        WHERE product_id = ? AND active != 0`
    )
    .bind(productId);
}
