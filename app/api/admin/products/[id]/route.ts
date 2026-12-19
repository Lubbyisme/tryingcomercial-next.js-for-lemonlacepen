import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { getDb } from "@/lib/inventory";
import { batchInChunks } from "@/lib/db-batch";
import {
  ensureCatalogSchema,
  getProductById,
} from "@/lib/product-repository";
import {
  validateProductInput,
  validateStatus,
  type ProductInput,
} from "@/lib/product-validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function newVariantId() {
  const random =
    globalThis.crypto?.randomUUID?.().replace(/-/g, "").slice(0, 16) ??
    Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `var_${random}`;
}

export async function GET(_request: Request, context: RouteContext) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ product });
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = getDb();
  if (!db) {
    return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
  }

  const { id } = await context.params;
  let payload: { status?: string } = {};
  try {
    payload = (await request.json()) as { status?: string };
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  const status = validateStatus(payload.status);
  if (!status) {
    return NextResponse.json(
      { error: "validation_error", fields: { status: "状态值无效。" } },
      { status: 400 }
    );
  }

  await ensureCatalogSchema(db);
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (status === "active" || status === "preorder") {
    const missing: string[] = [];
    if (!product.summary || product.summary.length < 10) missing.push("summary");
    if (!product.countryOfOrigin) missing.push("countryOfOrigin");
    if (!product.materials) missing.push("materials");
    if (!product.handlingTime) missing.push("handlingTime");
    if (!product.complianceConfirmedAt) missing.push("complianceConfirmed");
    if (product.images.some((image) => !image.alt.trim())) missing.push("images");
    if (product.ageGrade === "children" && !product.warning) missing.push("warning");
    if (missing.length > 0) {
      return NextResponse.json(
        {
          error: "compliance_required",
          missing,
          message: "商品资料或美国合规确认尚未完整，请进入编辑页完善后再上架。",
        },
        { status: 409 }
      );
    }
  }

  await db
    .prepare(
      `UPDATE products
       SET status = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(status, id)
    .run();

  return NextResponse.json({ ok: true, id, status });
}

export async function PUT(request: Request, context: RouteContext) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
  }

  const { id } = await context.params;

  let payload: ProductInput;
  try {
    payload = (await request.json()) as ProductInput;
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  const result = validateProductInput(payload, "update");
  if (!result.value) {
    return NextResponse.json(
      { error: "validation_error", fields: result.errors },
      { status: 400 }
    );
  }
  const data = result.value;

  try {
    await ensureCatalogSchema(db);
    const existing = await getProductById(id);
    if (!existing) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    // 分类/slug 唯一性（排除自己）
    const clash = await db
      .prepare("SELECT id FROM products WHERE category = ? AND slug = ? AND id != ?")
      .bind(data.category, data.slug, id)
      .first<{ id: string }>();
    if (clash) {
      return NextResponse.json(
        {
          error: "validation_error",
          fields: { slug: "这个分类下已经使用了相同 URL slug。" },
        },
        { status: 409 }
      );
    }

    const existingVariants = await db
      .prepare("SELECT id, sku FROM product_variants WHERE product_id = ?")
      .bind(id)
      .all<{ id: string; sku: string }>();
    const variantsInDb = existingVariants.results ?? [];
    const variantsById = new Map(variantsInDb.map((row) => [row.id, row]));
    const variantsBySku = new Map(variantsInDb.map((row) => [row.sku, row]));

    // 不允许修改已有 SKU 编码：它是库存、订单和旧购物车的稳定键。
    const skuConflictFields: Record<string, string> = {};
    data.variants.forEach((variant, index) => {
      if (variant.id && variantsById.has(variant.id)) {
        const dbSku = variantsById.get(variant.id)?.sku;
        if (dbSku && variant.sku !== dbSku) {
          skuConflictFields[`variants.${index}.sku`] =
            "已有 SKU 编码不能修改；如规格不同，请新增 SKU 并停用旧 SKU。";
        }
      }
    });

    const skuRows = await db
      .prepare(
        "SELECT sku, product_id FROM product_variants WHERE sku IN (" +
          data.variants.map(() => "?").join(",") +
          ")"
      )
      .bind(...data.variants.map((variant) => variant.sku))
      .all<{ sku: string; product_id: string }>();

    data.variants.forEach((variant, index) => {
      const usedByOther = (skuRows.results ?? []).find(
        (row) => row.sku === variant.sku && row.product_id !== id
      );
      if (usedByOther) {
        skuConflictFields[`variants.${index}.sku`] = "SKU 已被其他商品使用。";
      }
      const isExisting =
        (variant.id && variantsById.has(variant.id)) ||
        variantsBySku.has(variant.sku);
      if (!isExisting && variant.onHand === undefined) {
        skuConflictFields[`variants.${index}.onHand`] =
          "新增 SKU 必须填写初始库存；0 表示售罄。";
      }
    });

    if (Object.keys(skuConflictFields).length > 0) {
      return NextResponse.json(
        { error: "validation_error", fields: skuConflictFields },
        { status: 409 }
      );
    }

    const oldPath = `${existing.category}/${existing.slug}`;
    const nextPath = `${data.category}/${data.slug}`;
    const pathHistory = [...existing.pathHistory];
    if (oldPath !== nextPath && !pathHistory.includes(oldPath)) {
      pathHistory.unshift(oldPath);
    }

    const statements = [];

    statements.push(
      db
        .prepare(
          `UPDATE products SET
            category = ?, slug = ?, name = ?, collection = ?, tag = ?, summary = ?,
            detail_json = ?, specs_json = ?, price = ?, compare_at_price = ?,
            compare_at_basis = ?, art = ?, images_json = ?, status = ?, featured = ?,
            checkout_url = ?, seo_title = ?, seo_description = ?, country_of_origin = ?,
            materials = ?, weight_oz = ?, dimensions = ?, handling_time = ?,
            preorder_date = ?, age_grade = ?, warning = ?, final_sale = ?, tax_code = ?,
            path_history_json = ?,
            compliance_confirmed_at = CASE
              WHEN ? = 1 THEN datetime('now')
              ELSE compliance_confirmed_at
            END,
            updated_at = datetime('now')
           WHERE id = ?`
        )
        .bind(
          data.category,
          data.slug,
          data.name,
          data.collection,
          data.tag,
          data.summary,
          JSON.stringify(data.detail),
          JSON.stringify(data.specs),
          data.price,
          data.compareAtPrice,
          data.compareAtBasis,
          data.art,
          JSON.stringify(data.images),
          data.status,
          data.featured ? 1 : 0,
          data.checkoutUrl,
          data.seoTitle,
          data.seoDescription,
          data.countryOfOrigin,
          data.materials,
          data.weightOz,
          data.dimensions,
          data.handlingTime,
          data.preorderDate,
          data.ageGrade,
          data.warning,
          data.finalSale ? 1 : 0,
          data.taxCode,
          JSON.stringify(pathHistory),
          data.complianceConfirmed ? 1 : 0,
          id
        )
    );

    const retainedIds = new Set<string>();

    for (const variant of data.variants) {
      const existingVariant =
        (variant.id && variantsById.get(variant.id)) ||
        variantsBySku.get(variant.sku);
      const variantId = existingVariant?.id ?? newVariantId();
      retainedIds.add(variantId);

      if (existingVariant) {
        statements.push(
          db
            .prepare(
              `UPDATE product_variants SET
                label = ?, options_json = ?, price = ?, compare_at_price = ?,
                checkout_url = ?, image_ref = ?, position = ?, active = ?,
                updated_at = datetime('now')
               WHERE id = ? AND product_id = ?`
            )
            .bind(
              variant.label,
              JSON.stringify(variant.options),
              variant.price,
              variant.compareAtPrice,
              variant.checkoutUrl,
              variant.imageRef,
              variant.position,
              variant.active ? 1 : 0,
              variantId,
              id
            )
        );
      } else {
        statements.push(
          db
            .prepare(
              `INSERT INTO product_variants
                (id, product_id, sku, label, options_json, price, compare_at_price,
                 checkout_url, image_ref, position, active)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              variantId,
              id,
              variant.sku,
              variant.label,
              JSON.stringify(variant.options),
              variant.price,
              variant.compareAtPrice,
              variant.checkoutUrl,
              variant.imageRef,
              variant.position,
              variant.active ? 1 : 0
            )
        );
      }

      if (variant.onHand !== undefined) {
        // 显式传入库存（包括 0）才更新在库数量。
        statements.push(
          db
            .prepare(
              `INSERT INTO inventory (sku, on_hand, low_stock_at, updated_at)
               VALUES (?, ?, ?, datetime('now'))
               ON CONFLICT(sku) DO UPDATE SET
                 on_hand = excluded.on_hand,
                 low_stock_at = excluded.low_stock_at,
                 updated_at = datetime('now')`
            )
            .bind(variant.sku, variant.onHand, variant.lowStockAt)
        );
      } else {
        // 未传库存时绝不改 on_hand；只更新阈值，并确保库存行存在。
        statements.push(
          db
            .prepare(
              `INSERT INTO inventory (sku, on_hand, low_stock_at, updated_at)
               VALUES (?, 0, ?, datetime('now'))
               ON CONFLICT(sku) DO UPDATE SET
                 low_stock_at = excluded.low_stock_at,
                 updated_at = datetime('now')`
            )
            .bind(variant.sku, variant.lowStockAt)
        );
      }
    }

    // 表单中移除的旧 SKU 不物理删除，避免历史订单/退货失联；仅停用。
    for (const row of variantsInDb) {
      if (!retainedIds.has(row.id)) {
        statements.push(
          db
            .prepare(
              `UPDATE product_variants
               SET active = 0, updated_at = datetime('now')
               WHERE id = ? AND product_id = ?`
            )
            .bind(row.id, id)
        );
      }
    }

    await batchInChunks(db, statements);

    return NextResponse.json({
      ok: true,
      id,
      path: `/${data.category}/${data.slug}`.replace(/^\/+/, "/shop/"),
    });
  } catch (error) {
    console.error("[admin products] update failed", error);
    return NextResponse.json({ error: "catalog_write_failed" }, { status: 500 });
  }
}
