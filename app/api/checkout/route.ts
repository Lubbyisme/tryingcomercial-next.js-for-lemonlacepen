import { NextResponse } from "next/server";
import { PRODUCTS } from "@/lib/catalog";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FLAT } from "@/lib/shop";
import { availabilityFor, getDb, skuOf } from "@/lib/inventory";
import { allowRequest, clientIp } from "@/lib/rate-limit";

/**
 * 创建支付订单。
 * 价格全部在服务端依据 lib/catalog.ts 重新计算，前端传来的价格一律不采信。
 * 结账信息先写入 D1 的 orders 表（status = pending），支付成功后在 capture 中标记 paid。
 */

const PAYPAL_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

type IncomingItem = { slug?: string; category?: string; qty?: number };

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

function makeOrderRef() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LMP-${date}-${rand}`;
}

export async function POST(request: Request) {
  const db = getDb();

  // 同一 IP 10 分钟内最多 6 次建单，防止脚本循环调用耗尽 D1 配额
  if (!(await allowRequest(db, `checkout:${clientIp(request)}`))) {
    return NextResponse.json({ error: "too_many_requests" }, { status: 429 });
  }

  let payload: { items?: IncomingItem[]; customer?: Customer } = {};
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const incoming = Array.isArray(payload.items) ? payload.items : [];
  const lines = incoming.flatMap((raw) => {
    const product = PRODUCTS.find(
      (entry) => entry.slug === raw.slug && entry.category === raw.category
    );
    if (!product) return [];
    const qty = Math.max(1, Math.min(20, Number(raw.qty) || 1));
    return [{ product, qty }];
  });

  if (lines.length === 0) {
    return NextResponse.json({ error: "empty_cart" }, { status: 400 });
  }

  const customer = payload.customer ?? {};
  const email = (customer.email ?? "").trim().toLowerCase();
  if (!email || !email.includes("@") || email.length > 254) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  const subtotal = lines.reduce(
    (sum, line) => sum + line.product.price * line.qty,
    0
  );
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT;
  const total = subtotal + shipping;

  // 库存校验：可售 = 在库 − 15 分钟内未付款订单占用
  if (db) {
    try {
      const skus = lines.map((line) =>
        skuOf(line.product.category, line.product.slug)
      );
      const stock = await availabilityFor(db, skus);
      for (const line of lines) {
        const sku = skuOf(line.product.category, line.product.slug);
        const row = stock[sku];
        if (row && row.available < line.qty) {
          return NextResponse.json(
            { error: "insufficient_stock", sku, available: row.available },
            { status: 409 }
          );
        }
      }
    } catch {
      // 库存读取失败不阻断下单，避免数据库异常导致完全无法收款
    }
  }

  // 先落库，确保即使支付未接入也能看到完整的结账线索
  const orderRef = makeOrderRef();
  if (db) {
    const columns =
      "(id, email, first_name, last_name, address, postal, city, state, country, items, subtotal, shipping, total, currency, status)";
    const values =
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'pending')";
    const bindAll = (statement: ReturnType<typeof db.prepare>) =>
      statement.bind(
        orderRef,
        email,
        (customer.firstName ?? "").slice(0, 80),
        (customer.lastName ?? "").slice(0, 80),
        (customer.address ?? "").slice(0, 200),
        (customer.postal ?? "").slice(0, 20),
        (customer.city ?? "").slice(0, 80),
        (customer.state ?? "").slice(0, 40),
        (customer.country ?? "").slice(0, 2).toUpperCase(),
        JSON.stringify(
          lines.map((line) => ({
            slug: line.product.slug,
            category: line.product.category,
            name: line.product.name,
            price: line.product.price,
            qty: line.qty,
          }))
        ),
        subtotal,
        shipping,
        total
      );

    try {
      await bindAll(db.prepare(`INSERT INTO orders ${columns} ${values}`)).run();
    } catch {
      // 兼容尚未添加 state 列的旧表结构
      try {
        await db
          .prepare(
            `INSERT INTO orders
              (id, email, first_name, last_name, address, postal, city, country,
               items, subtotal, shipping, total, currency, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'pending')`
          )
          .bind(
            orderRef,
            email,
            (customer.firstName ?? "").slice(0, 80),
            (customer.lastName ?? "").slice(0, 80),
            (customer.address ?? "").slice(0, 200),
            (customer.postal ?? "").slice(0, 20),
            (customer.city ?? "").slice(0, 80),
            (customer.country ?? "").slice(0, 2).toUpperCase(),
            JSON.stringify(
              lines.map((line) => ({
                slug: line.product.slug,
                category: line.product.category,
                name: line.product.name,
                price: line.product.price,
                qty: line.qty,
              }))
            ),
            subtotal,
            shipping,
            total
          )
          .run();
      } catch {
        // 订单记录失败不阻断收款流程
      }
    }
  }

  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_SECRET;

  if (!clientId || !secret) {
    return NextResponse.json(
      { error: "payment_not_configured", orderRef },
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
              value: total.toFixed(2),
              breakdown: {
                item_total: { currency_code: "USD", value: subtotal.toFixed(2) },
                shipping: { currency_code: "USD", value: shipping.toFixed(2) },
              },
            },
            items: lines.map((line) => ({
              name: line.product.name.slice(0, 127),
              quantity: String(line.qty),
              unit_amount: {
                currency_code: "USD",
                value: line.product.price.toFixed(2),
              },
              category: "PHYSICAL_GOODS",
            })),
          },
        ],
        application_context: {
          brand_name: "Lemonlacepen",
          user_action: "PAY_NOW",
          shipping_preference: "GET_FROM_FILE",
          return_url: `${origin}/checkout/success`,
          cancel_url: `${origin}/checkout`,
        },
      }),
    });

    if (!orderResponse.ok) {
      return NextResponse.json({ error: "paypal_order_failed" }, { status: 502 });
    }

    const order = (await orderResponse.json()) as {
      id: string;
      links?: { rel: string; href: string }[];
    };
    const approveUrl = order.links?.find((link) => link.rel === "approve")?.href;

    if (!approveUrl) {
      return NextResponse.json({ error: "no_approve_link" }, { status: 502 });
    }

    if (db) {
      try {
        await db
          .prepare("UPDATE orders SET paypal_order_id = ? WHERE id = ?")
          .bind(order.id, orderRef)
          .run();
      } catch {
        // 忽略：paypal_order_id 仅用于对账
      }
    }

    return NextResponse.json({
      approveUrl,
      orderId: order.id,
      orderRef,
      total,
    });
  } catch {
    return NextResponse.json({ error: "paypal_unreachable" }, { status: 502 });
  }
}
