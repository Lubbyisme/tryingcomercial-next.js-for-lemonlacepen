import { NextResponse } from "next/server";
import { listCatalog } from "@/lib/product-repository";
import { availabilityFor, getDb } from "@/lib/inventory";
import { allowRequest, clientIp } from "@/lib/rate-limit";
import {
  variantPrice,
  type CatalogProduct,
  type ProductVariant,
} from "@/lib/product-types";
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_COUNTRIES,
  SHIPPING_FLAT,
} from "@/lib/shop";
import {
  TaxServiceError,
  calculateUsSalesTax,
  type TaxCalculation,
} from "@/lib/tax";
import {
  MAX_QUOTE_ITEM_ROWS,
  QUOTE_MAX_QTY,
  cleanRef,
  fromCents,
  normalizeAddress,
  normalizeCountry,
  normalizeQuantity,
  resolveItem,
  shippingCentsFor,
  toCents,
  totalCentsFor,
  validateUsAddress,
  type ResolvedItem,
} from "@/lib/checkout-totals";
import type { StockSnapshot } from "@/lib/inventory";

/**
 * POST /api/checkout/quote
 *
 * 服务端重算商品价格、运费、美国销售税与总价的“报价”接口：
 * - 不锁定/扣减库存，库存仅作为可用性提示返回；
 * - 不持久化报价，最终下单 /api/checkout（Task 9）会再次解析与计税；
 * - 美国地址缺少州/邮编返回 400 invalid_address；
 * - 未配置 TaxJar key / 发货地返回 503 tax_not_configured；
 * - TaxJar 失败返回 502 tax_provider_error；
 * - 非美国地址首版销售税为 0、taxMode=not_applicable，并提示进口关税可能适用。
 */

// 报价可能在用户填写地址时被多次请求，限流阈值比建单接口宽松；仍按 IP 滑动窗口。
const QUOTE_RATE_LIMIT = 30; // 每 600 秒

type CustomerBody = {
  country?: unknown;
  state?: unknown;
  postal?: unknown;
  zip?: unknown;
  city?: unknown;
  address?: unknown;
  street?: unknown;
};

type MergedLine = {
  sku: string;
  product: CatalogProduct;
  variant: ProductVariant;
  qty: number;
  unitCents: number;
  lineCents: number;
  matchedBy: "sku" | "legacy_path";
};

type StockStatus =
  | "in_stock"
  | "low_stock"
  | "insufficient"
  | "out_of_stock"
  | "unknown";

function errorResponse(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export async function POST(request: Request) {
  const db = getDb();

  if (
    !(await allowRequest(db, `quote:${clientIp(request)}`, QUOTE_RATE_LIMIT))
  ) {
    return errorResponse({ error: "too_many_requests" }, 429);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorResponse({ error: "bad_request" }, 400);
  }

  const body = asObject(payload);
  const rawItems = body?.items;

  if (!Array.isArray(rawItems)) {
    return errorResponse(
      { error: "invalid_items", items: [], message: "items must be an array" },
      400
    );
  }
  if (rawItems.length === 0) {
    return errorResponse({ error: "empty_cart" }, 400);
  }
  if (rawItems.length > MAX_QUOTE_ITEM_ROWS) {
    return errorResponse(
      {
        error: "too_many_items",
        maxItems: MAX_QUOTE_ITEM_ROWS,
      },
      400
    );
  }

  /* 1. 清洗并校验每行数量（1–20 的整数）。 */
  const quantityErrors: Array<{
    index: number;
    sku?: string;
    qty: unknown;
  }> = [];

  const normalizedRows = rawItems.map((raw, index) => {
    const item = asObject(raw) ?? {};
    const sku = cleanRef(item.sku);
    const category = cleanRef(item.category).toLowerCase();
    const slug = cleanRef(item.slug).toLowerCase();
    const qty = normalizeQuantity(item.qty);

    if (qty === null) {
      quantityErrors.push({
        index,
        ...(sku ? { sku } : {}),
        qty:
          typeof item.qty === "number" || typeof item.qty === "string"
            ? item.qty
            : null,
      });
    }

    return { index, sku, category, slug, qty };
  });

  if (quantityErrors.length > 0) {
    return errorResponse(
      {
        error: "invalid_quantity",
        minQty: 1,
        maxQty: QUOTE_MAX_QTY,
        details: quantityErrors,
      },
      400
    );
  }

  /* 2. 通过商品仓储解析 SKU / 旧 category+slug（D1 不可用时自动静态回退）。 */
  const products = await listCatalog();

  const unresolved: Array<{
    index: number;
    sku?: string;
    category?: string;
    slug?: string;
  }> = [];
  const resolvedRows: Array<{
    index: number;
    qty: number;
    match: ResolvedItem<CatalogProduct>;
  }> = [];

  for (const row of normalizedRows) {
    const match = resolveItem(products, {
      sku: row.sku,
      category: row.category,
      slug: row.slug,
    });

    if (!match) {
      unresolved.push({
        index: row.index,
        ...(row.sku ? { sku: row.sku } : {}),
        ...(row.category ? { category: row.category } : {}),
        ...(row.slug ? { slug: row.slug } : {}),
      });
      continue;
    }

    resolvedRows.push({
      index: row.index,
      qty: row.qty as number,
      match,
    });
  }

  if (unresolved.length > 0) {
    return errorResponse(
      {
        error: "invalid_items",
        message: "One or more items could not be found in the catalog.",
        items: unresolved,
      },
      400
    );
  }

  /* 3. 合并相同 SKU，并由服务端重算价格（不采信前端金额）。 */
  const mergedBySku = new Map<string, MergedLine>();

  for (const row of resolvedRows) {
    const { product, variant, matchedBy } = row.match;
    const unitCents = toCents(variantPrice(product, variant));
    const existing = mergedBySku.get(variant.sku);

    if (existing) {
      existing.qty += row.qty;
      existing.lineCents = existing.unitCents * existing.qty;
    } else {
      mergedBySku.set(variant.sku, {
        sku: variant.sku,
        product,
        variant,
        qty: row.qty,
        unitCents,
        lineCents: unitCents * row.qty,
        matchedBy,
      });
    }
  }

  const lines = [...mergedBySku.values()];

  const overLimit = lines
    .filter((line) => line.qty > QUOTE_MAX_QTY)
    .map((line) => ({ sku: line.sku, qty: line.qty }));
  if (overLimit.length > 0) {
    return errorResponse(
      {
        error: "invalid_quantity",
        maxQty: QUOTE_MAX_QTY,
        details: overLimit,
      },
      400
    );
  }

  const subtotalCents = lines.reduce((sum, line) => sum + line.lineCents, 0);
  const shippingCents = shippingCentsFor(
    subtotalCents,
    FREE_SHIPPING_THRESHOLD,
    SHIPPING_FLAT
  );

  /* 4. 规范化收货地址；未填国家时沿用结账页默认 US。 */
  const customer: CustomerBody = asObject(body?.customer) ?? {};
  // 未传国家时沿用结账页默认值 US；任何非 US 国家/地区均按 not_applicable 处理。
  const country = normalizeCountry(customer.country) || "US";
  if (!SHIPPING_COUNTRIES.some((item) => item.code === country)) {
    return errorResponse(
      {
        error: "unsupported_country",
        message: "Shipping is not available for the selected country.",
      },
      400
    );
  }

  const address = normalizeAddress({ ...customer, country });

  if (address.isUs) {
    const validation = validateUsAddress(address);
    if (
      validation.missing.length > 0 ||
      validation.invalid.length > 0
    ) {
      return errorResponse(
        {
          error: "invalid_address",
          missing: validation.missing,
          invalid: validation.invalid,
        },
        400
      );
    }
  }

  /* 5. 库存只读取信息，不锁库存、不阻断报价。 */
  const skus = lines.map((line) => line.sku);
  let stockBySku: Record<string, StockSnapshot> = {};
  if (db) {
    try {
      stockBySku = await availabilityFor(db, skus);
    } catch (error) {
      console.error("[quote] availability lookup failed", error);
      stockBySku = {};
    }
  }

  const availabilityErrors: Array<{
    sku: string;
    requestedQty: number;
    available: number;
    code: "insufficient_stock";
  }> = [];

  const responseLines = lines.map((line) => {
    const stock = stockBySku[line.sku] ?? null;
    let available: number | null = null;
    let stockStatus: StockStatus = "unknown";

    if (stock) {
      available = stock.available;
      if (stock.available <= 0) {
        stockStatus = "out_of_stock";
      } else if (stock.available < line.qty) {
        stockStatus = "insufficient";
      } else if (stock.available <= stock.lowStockAt) {
        stockStatus = "low_stock";
      } else {
        stockStatus = "in_stock";
      }

      if (stockStatus === "out_of_stock" || stockStatus === "insufficient") {
        availabilityErrors.push({
          sku: line.sku,
          requestedQty: line.qty,
          available: stock.available,
          code: "insufficient_stock",
        });
      }
    }

    return {
      sku: line.sku,
      name: line.product.name,
      variantLabel: line.variant.label || "Standard",
      unitPrice: fromCents(line.unitCents),
      qty: line.qty,
      lineTotal: fromCents(line.lineCents),
      available,
      stockStatus,
      matchedBy: line.matchedBy,
    };
  });

  /* 6. 非美国地址：首版不算美国销售税，附带进口/关税提示。 */
  if (!address.isUs) {
    const totalCents = totalCentsFor(subtotalCents, shippingCents, 0);

    return NextResponse.json(
      {
        currency: "USD",
        taxMode: "not_applicable",
        lines: responseLines,
        subtotal: fromCents(subtotalCents),
        shipping: fromCents(shippingCents),
        tax: 0,
        total: fromCents(totalCents),
        taxRate: 0,
        taxJurisdiction: null,
        taxReference: null,
        importDutiesNote: true,
        availabilityErrors,
        shippingAddress: {
          country: address.country,
          state: address.state || address.stateInput,
          postal: address.postal || address.postalInput,
          city: address.city,
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  /* 7. 美国地址：必须真实请求 TaxJar；未配置或失败一律失败关闭。 */
  let tax: TaxCalculation;
  try {
    tax = await calculateUsSalesTax({
      to: {
        country: "US",
        state: address.state,
        zip: address.postal,
        city: address.city,
        street: address.street,
      },
      amount: fromCents(subtotalCents),
      shipping: fromCents(shippingCents),
      lines: lines.map((line) => ({
        id: line.sku,
        quantity: line.qty,
        unitPrice: fromCents(line.unitCents),
        productTaxCode: line.product.taxCode || null,
      })),
    });
  } catch (error) {
    if (error instanceof TaxServiceError) {
      const status =
        error.code === "tax_not_configured"
          ? 503
          : 502;
      return errorResponse(
        {
          error: error.code,
          message: error.safeMessage,
          ...(error.details ?? {}),
        },
        status
      );
    }

    console.error("[quote] unexpected tax error", error);
    return errorResponse(
      {
        error: "tax_provider_error",
        message: "Tax calculation failed. Please try again shortly.",
      },
      502
    );
  }

  // TaxJar 金额先归整到美分，后续全部使用整数美分求和，保证勾稽一致。
  const taxCents = toCents(tax.amountToCollect);
  const totalCents = totalCentsFor(subtotalCents, shippingCents, taxCents);

  return NextResponse.json(
    {
      currency: "USD",
      taxMode: "us_sales_tax",
      taxProvider: tax.provider,
      lines: responseLines,
      subtotal: fromCents(subtotalCents),
      shipping: fromCents(shippingCents),
      tax: fromCents(taxCents),
      total: fromCents(totalCents),
      taxRate: tax.rate,
      taxJurisdiction: tax.jurisdiction.label,
      taxJurisdictionDetail: tax.jurisdiction,
      taxReference: tax.reference,
      taxHasNexus: tax.hasNexus,
      importDutiesNote: false,
      availabilityErrors,
      shippingAddress: {
        country: "US",
        state: address.state,
        postal: address.postal,
        city: address.city,
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
