import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { getDb } from "@/lib/inventory";
import { batchInChunks } from "@/lib/db-batch";
import {
  ensureCatalogSchema,
  listAdminProducts,
} from "@/lib/product-repository";
import {
  validateProductInput,
  type ProductInput,
} from "@/lib/product-validation";

export const dynamic = "force-dynamic";

function newId(prefix: string) {
  const random =
    globalThis.crypto?.randomUUID?.().replace(/-/g, "").slice(0, 16) ??
    Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}_${random}`;
}

export async function GET(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = getDb();
  if (!db) {
    return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  try {
    const products = await listAdminProducts({
      q: url.searchParams.get("q") ?? "",
      category: url.searchParams.get("category") ?? "",
      status: url.searchParams.get("status") ?? "",
      collection: url.searchParams.get("collection") ?? "",
    });
    return NextResponse.json({ products: products ?? [] });
  } catch (error) {
    console.error("[admin products] list failed", error);
    return NextResponse.json({ error: "catalog_read_failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });
  }

  let payload: ProductInput;
  try {
    payload = (await request.json()) as ProductInput;
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  const result = validateProductInput(payload, "create");
  if (!result.value) {
    return NextResponse.json(
      { error: "validation_error", fields: result.errors },
      { status: 400 }
    );
  }
  const data = result.value;

  // 新建商品的每个启用/停用 SKU 都需要明确库存；校验器已要求启用项，这里兜底新行。
  for (const [index, variant] of data.variants.entries()) {
    if (variant.onHand === undefined) {
      return NextResponse.json(
        {
          error: "validation_error",
          fields: {
            [`variants.${index}.onHand`]: "请填写库存数量；0 表示售罄。",
          },
        },
        { status: 400 }
      );
    }
  }

  try {
    await ensureCatalogSchema(db);

    const existingPath = await db
      .prepare("SELECT id FROM products WHERE category = ? AND slug = ?")
      .bind(data.category, data.slug)
      .first<{ id: string }>();
    if (existingPath) {
      return NextResponse.json(
        {
          error: "validation_error",
          fields: { slug: "这个分类下已经使用了相同 URL slug。" },
        },
        { status: 409 }
      );
    }

    const skuRows = await db
      .prepare("SELECT sku, product_id FROM product_variants WHERE sku IN (" +
        data.variants.map(() => "?").join(",") +
        ")")
      .bind(...data.variants.map((variant) => variant.sku))
      .all<{ sku: string; product_id: string }>();
    if ((skuRows.results ?? []).length > 0) {
      const fields: Record<string, string> = {};
      data.variants.forEach((variant, index) => {
        if ((skuRows.results ?? []).some((row) => row.sku === variant.sku)) {
          fields[`variants.${index}.sku`] = "SKU 已被其他商品使用。";
        }
      });
      return NextResponse.json(
        { error: "validation_error", fields },
        { status: 409 }
      );
    }

    const productId = newId("prod");
    const statements = [];

    statements.push(
      db
        .prepare(
          `INSERT INTO products (
            id, category, slug, name, collection, tag, summary, detail_json, specs_json,
            price, compare_at_price, compare_at_basis, art, images_json, status, featured,
            checkout_url, seo_title, seo_description, country_of_origin, materials,
            weight_oz, dimensions, handling_time, preorder_date, age_grade, warning,
            final_sale, tax_code, path_history_json, compliance_confirmed_at, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]',
            CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, 0)`
        )
        .bind(
          productId,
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
          data.complianceConfirmed ? 1 : 0
        )
    );

    for (const variant of data.variants) {
      const variantId = newId("var");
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
            productId,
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
          .bind(variant.sku, variant.onHand ?? 0, variant.lowStockAt)
      );
    }

    await batchInChunks(db, statements);

    return NextResponse.json({
      ok: true,
      id: productId,
      path: `/shop/${data.category}/${data.slug}`,
    });
  } catch (error) {
    console.error("[admin products] create failed", error);
    return NextResponse.json({ error: "catalog_write_failed" }, { status: 500 });
  }
}
