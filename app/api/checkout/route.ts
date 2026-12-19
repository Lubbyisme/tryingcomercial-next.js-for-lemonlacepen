import { NextResponse } from "next/server";
import { ensureCatalogSchema, listCatalog } from "@/lib/product-repository";
import {
  availabilityFor,
  getDb,
  reserveStock,
  type D1Like,
} from "@/lib/inventory";
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_COUNTRIES,
  SHIPPING_FLAT,
} from "@/lib/shop";
import { allowRequest, clientIp } from "@/lib/rate-limit";
import {
  TaxServiceError,
  calculateUsSalesTax,
  type TaxCalculation,
} from "@/lib/tax";
import {
  formatCents,
  fromCents,
  normalizeAddress,
  normalizeQuantity,
  resolveItem,
  shippingCentsFor,
  toCents,
  totalCentsFor,
  validateUsAddress,
} from "@/lib/checkout-totals";

/**
 * 创建 PayPal Orders v2 支付订单。
 * 商品、变体、价格、库存、运费和销售税全部由服务端重算，前端金额不采信。
 */

export const dynamic = "force-dynamic";

const PAYPAL_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

type IncomingItem = {
  sku?: string;
  slug?: string;
  category?: string;
  qty?: number | string;
};

type Customer = {
  email?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  postal?: string;
  city?: string;
  state?: string;
  country?: string;
};

type ResolvedLine = {
  sku: string;
  slug: string;
  category: string;
  name: string;
  variantLabel: string;
  price: number;
  qty: number;
  taxCode?: string | null;
};

function makeOrderRef() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LMP-${date}-${rand}`;
}

async function cancelPendingOrder(
  db: D1Like | undefined,
  orderRef: string,
  status: string
) {
  if (!db) return;
  try {
    // 释放预留和 pending 终态翻转在同一个 batch；只有仍是 pending 的订单会被取消。
    await db.batch([
      db
        .prepare(
          `UPDATE stock_reservations
              SET status = 'released', updated_at = datetime('now')
            WHERE order_id = ?
              AND status = 'held'
              AND EXISTS (
                SELECT 1 FROM orders o
                 WHERE o.id = ? AND o.status = 'pending'
              )`
        )
        .bind(orderRef, orderRef),
      db
        .prepare(
          `UPDATE orders
              SET status = ?
            WHERE id = ? AND status = 'pending'`
        )
        .bind(status, orderRef),
    ]);
  } catch (error) {
    console.error("[checkout] cancel pending order failed", orderRef, error);
  }
}

export async function POST(request: Request) {
  const db = getDb();

  // 同一 IP 10 分钟内最多 6 次建单，防止脚本循环调用耗尽 D1/PayPal 配额。
  if (!(await allowRequest(db, `checkout:${clientIp(request)}`))) {
    return NextResponse.json({ error: "too_many_requests" }, { status: 429 });
  }

  let payload: { items?: IncomingItem[]; customer?: Customer } = {};
  try {
    payload = (await request.json()) as {
      items?: IncomingItem[];
      customer?: Customer;
    };
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const incoming = Array.isArray(payload.items) ? payload.items.slice(0, 50) : [];
  if (incoming.length === 0) {
    return NextResponse.json({ error: "empty_cart" }, { status: 400 });
  }

  const customer = payload.customer ?? {};
  const email = (customer.email ?? "").trim().toLowerCase();
  if (!email || !email.includes("@") || email.length > 254) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  // 缺省国家与结账表单保持一致为 US；绝不能把空国家当成“非美国免税区”。
  const countryCode = normalizeAddress({
    country: customer.country || "US",
  }).country;
  if (!SHIPPING_COUNTRIES.some((item) => item.code === countryCode)) {
    return NextResponse.json(
      {
        error: "unsupported_country",
        message: "Shipping is not available for the selected country.",
      },
      { status: 400 }
    );
  }

  const address = normalizeAddress({ ...customer, country: countryCode });
  if (address.isUs) {
    const addressIssues = validateUsAddress(address);
    if (addressIssues.missing.length || addressIssues.invalid.length) {
      return NextResponse.json(
        {
          error: "invalid_address",
          details: addressIssues,
        },
        { status: 400 }
      );
    }
  }

  const missingAddressLines = [
    !address.street.trim() ? "address" : "",
    !address.city.trim() ? "city" : "",
    !address.postal.trim() ? "postal" : "",
  ].filter(Boolean);
  if (missingAddressLines.length > 0) {
    return NextResponse.json(
      {
        error: "invalid_address",
        details: { missing: missingAddressLines, invalid: [] },
      },
      { status: 400 }
    );
  }

  const products = await listCatalog();
  const merged = new Map<string, ResolvedLine>();

  for (const raw of incoming) {
    const qty = normalizeQuantity(raw.qty);
    if (qty === null) {
      return NextResponse.json(
        { error: "invalid_quantity", sku: raw.sku ?? "" },
        { status: 400 }
      );
    }

    const resolved = resolveItem(products, {
      sku: raw.sku,
      category: raw.category,
      slug: raw.slug,
    });
    if (!resolved) continue;

    const { product, variant } = resolved;
    const unitPrice =
      typeof variant.price === "number" && Number.isFinite(variant.price)
        ? variant.price
        : product.price;

    const existing = merged.get(variant.sku);
    if (existing) {
      existing.qty = Math.min(20, existing.qty + qty);
    } else {
      merged.set(variant.sku, {
        sku: variant.sku,
        slug: product.slug,
        category: product.category,
        name: product.name,
        variantLabel:
          variant.label && variant.label !== "Standard" ? variant.label : "",
        price: unitPrice,
        qty,
        taxCode: product.taxCode || null,
      });
    }
  }

  const lines = [...merged.values()];
  if (lines.length === 0) {
    return NextResponse.json({ error: "empty_cart" }, { status: 400 });
  }
  if (lines.some((line) => line.qty > 20)) {
    return NextResponse.json({ error: "invalid_quantity" }, { status: 400 });
  }

  const subtotalCents = lines.reduce(
    (sum, line) => sum + toCents(line.price) * line.qty,
    0
  );
  const shippingCents = shippingCentsFor(
    subtotalCents,
    FREE_SHIPPING_THRESHOLD,
    SHIPPING_FLAT
  );

  // 库存校验：可售 = 在库 − 15 分钟内未付款订单占用。
  if (db) {
    try {
      const stock = await availabilityFor(
        db,
        lines.map((line) => line.sku)
      );
      for (const line of lines) {
        const row = stock[line.sku];
        if (row && row.available < line.qty) {
          return NextResponse.json(
            {
              error: "insufficient_stock",
              sku: line.sku,
              available: row.available,
            },
            { status: 409 }
          );
        }
      }
    } catch (error) {
      // 库存服务异常时不能盲目放行，否则可能超卖；由客户端稍后重试。
      console.error("[checkout] stock check failed", error);
      return NextResponse.json(
        { error: "inventory_unavailable" },
        { status: 503 }
      );
    }
  }

  // 美国地址必须通过 TaxJar 计算销售税；缺少 Key/发货地或供应商错误时失败关闭。
  let tax: TaxCalculation | null = null;
  let taxCents = 0;
  if (address.isUs) {
    try {
      tax = await calculateUsSalesTax({
        to: {
          country: address.country,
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
          unitPrice: line.price,
          productTaxCode: line.taxCode,
        })),
      });
      taxCents = toCents(tax.amountToCollect);
    } catch (error) {
      if (error instanceof TaxServiceError) {
        const status = error.code === "tax_not_configured" ? 503 : 502;
        return NextResponse.json(
          {
            error: error.code,
            message: error.safeMessage,
            details: error.details,
          },
          { status }
        );
      }
      console.error("[checkout] tax calculation failed", error);
      return NextResponse.json(
        { error: "tax_provider_error" },
        { status: 502 }
      );
    }
  }

  const totalCents = totalCentsFor(subtotalCents, shippingCents, taxCents);
  const orderRef = makeOrderRef();

  const orderItemsJson = JSON.stringify(
    lines.map((line) => ({
      sku: line.sku,
      slug: line.slug,
      category: line.category,
      variantLabel: line.variantLabel,
      name: line.name,
      price: line.price,
      qty: line.qty,
      taxCode: line.taxCode ?? null,
    }))
  );

  if (db) {
    try {
      await ensureCatalogSchema(db);
      await db
        .prepare(
          `INSERT INTO orders (
            id, email, first_name, last_name, address, postal, city, state, country,
            items, subtotal, shipping, tax_amount, tax_rate, tax_jurisdiction,
            tax_reference, total, currency, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'pending')`
        )
        .bind(
          orderRef,
          email,
          (customer.firstName ?? "").slice(0, 80),
          (customer.lastName ?? "").slice(0, 80),
          (customer.address ?? "").slice(0, 200),
          (customer.postal ?? "").slice(0, 20),
          (customer.city ?? "").slice(0, 80),
          address.state.slice(0, 40),
          address.country.slice(0, 2).toUpperCase(),
          orderItemsJson,
          fromCents(subtotalCents),
          fromCents(shippingCents),
          fromCents(taxCents),
          tax?.rate ?? null,
          tax?.jurisdiction?.label ?? "",
          tax?.reference ?? "",
          fromCents(totalCents)
        )
        .run();
    } catch (error) {
      // 无法在自己的订单系统中落库时不能继续创建 PayPal 单，否则可能已收款但无订单/库存记录。
      console.error("[checkout] order insert failed", error);
      return NextResponse.json(
        { error: "order_persist_failed" },
        { status: 503 }
      );
    }

    const reservation = await reserveStock(
      db,
      orderRef,
      lines.map((line) => ({ sku: line.sku, qty: line.qty }))
    );

    if (!reservation.ok) {
      await cancelPendingOrder(db, orderRef, "stock_failed");
      if (reservation.reason === "insufficient_stock") {
        const first = reservation.insufficient[0];
        return NextResponse.json(
          {
            error: "insufficient_stock",
            sku: first?.sku,
            available: first?.available ?? 0,
            items: reservation.insufficient,
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          error:
            reservation.reason === "busy"
              ? "inventory_busy"
              : "inventory_unavailable",
        },
        { status: 503 }
      );
    }
  }

  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_SECRET;

  if (!clientId || !secret) {
    await cancelPendingOrder(db, orderRef, "payment_unavailable");
    return NextResponse.json(
      {
        error: "payment_not_configured",
        orderRef,
        totals: {
          subtotal: fromCents(subtotalCents),
          shipping: fromCents(shippingCents),
          tax: fromCents(taxCents),
          total: fromCents(totalCents),
        },
      },
      { status: 503 }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;

  try {
    const auth = Buffer.from(`${clientId}:${secret}`).toString("base64");
    const tokenResponse = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      cache: "no-store",
    });

    if (!tokenResponse.ok) {
      await cancelPendingOrder(db, orderRef, "payment_auth_failed");
      return NextResponse.json({ error: "paypal_auth_failed" }, { status: 502 });
    }
    const { access_token: accessToken } = (await tokenResponse.json()) as {
      access_token: string;
    };

    const orderResponse = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            reference_id: orderRef,
            description: `Lemonlacepen — ${lines.length} line(s)`,
            amount: {
              currency_code: "USD",
              value: formatCents(totalCents),
              breakdown: {
                item_total: {
                  currency_code: "USD",
                  value: formatCents(subtotalCents),
                },
                shipping: {
                  currency_code: "USD",
                  value: formatCents(shippingCents),
                },
                tax_total: {
                  currency_code: "USD",
                  value: formatCents(taxCents),
                },
              },
            },
            items: lines.map((line) => ({
              name: [line.name, line.variantLabel].filter(Boolean).join(" · ").slice(0, 127),
              quantity: String(line.qty),
              unit_amount: {
                currency_code: "USD",
                value: line.price.toFixed(2),
              },
              category: "PHYSICAL_GOODS",
              sku: line.sku.slice(0, 127),
            })),
            shipping: {
              type: "SHIPPING",
              name: {
                full_name:
                  `${(customer.firstName ?? "").trim()} ${(customer.lastName ?? "").trim()}`
                    .trim()
                    .slice(0, 300) || "Customer",
              },
              address: {
                address_line_1: address.street.slice(0, 300),
                admin_area_2: address.city.slice(0, 120),
                ...(address.state ? { admin_area_1: address.state.slice(0, 10) } : {}),
                postal_code: address.postal.slice(0, 60),
                country_code: address.country,
              },
            },
          },
        ],
        application_context: {
          brand_name: "Lemonlacepen",
          user_action: "PAY_NOW",
          // 税额按表单地址计算；要求 PayPal 使用同一收货地址，避免买家在 PayPal 改到高税率地区。
          shipping_preference: "SET_PROVIDED_ADDRESS",
          return_url: `${origin}/checkout/success`,
          cancel_url: `${origin}/checkout`,
        },
      }),
    });

    if (!orderResponse.ok) {
      const errorText = await orderResponse.text().catch(() => "");
      console.error("[paypal] create order failed", orderResponse.status, errorText.slice(0, 500));
      await cancelPendingOrder(db, orderRef, "payment_create_failed");
      return NextResponse.json({ error: "paypal_order_failed" }, { status: 502 });
    }

    const order = (await orderResponse.json()) as {
      id: string;
      links?: { rel: string; href: string }[];
    };
    const approveUrl = order.links?.find((link) => link.rel === "approve")?.href;

    if (!approveUrl) {
      await cancelPendingOrder(db, orderRef, "payment_no_approve_link");
      return NextResponse.json({ error: "no_approve_link" }, { status: 502 });
    }

    if (db) {
      try {
        await db
          .prepare("UPDATE orders SET paypal_order_id = ? WHERE id = ?")
          .bind(order.id, orderRef)
          .run();
      } catch (error) {
        // 绑定失败会导致 capture 无法定位订单和扣库存；不把 approve 链接交给买家，并释放本地预留。
        console.error("[checkout] paypal order binding failed", error);
        await cancelPendingOrder(db, orderRef, "binding_failed");
        return NextResponse.json(
          { error: "order_binding_failed" },
          { status: 503 }
        );
      }
    }

    return NextResponse.json({
      approveUrl,
      orderId: order.id,
      orderRef,
      total: fromCents(totalCents),
      tax: fromCents(taxCents),
    });
  } catch (error) {
    console.error("[paypal] unreachable", error);
    await cancelPendingOrder(db, orderRef, "payment_unreachable");
    return NextResponse.json({ error: "paypal_unreachable" }, { status: 502 });
  }
}
