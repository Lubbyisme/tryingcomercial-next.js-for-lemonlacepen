import type { D1Like, D1Statement } from "@/lib/inventory";

/**
 * D1 batch 对单次语句数量和参数总量有限制。商品 SKU 较多时按块提交，
 * 避免一个超长 batch 被拒绝。常规小批量仍在同一个 batch 中原子提交。
 */
export async function batchInChunks(
  db: D1Like,
  statements: D1Statement[],
  chunkSize = 50
): Promise<void> {
  if (statements.length === 0) return;
  for (let index = 0; index < statements.length; index += chunkSize) {
    await db.batch(statements.slice(index, index + chunkSize));
  }
}
