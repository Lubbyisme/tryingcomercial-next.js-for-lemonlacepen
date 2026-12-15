import { NextResponse } from "next/server";
import { PRODUCTS } from "@/lib/catalog";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FLAT } from "@/lib/shop";

/**
 * 创建支付订单。
 * 价格全部在服务端依据 lib/catalog.ts 重新计算，前端传来的价格一律不采信。
 * 需要在 .env.local 配置 PAYPAL_CLIENT_ID / PAYPAL_SECRET 才会真正跳转支付。
 */

const PAYPAL_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

type IncomingItem = { slug?: string; category?: string; qty?: number };

export async function POST(request: Request) {
  let payload: { items?: IncomingItem[] } = {};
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

  const subtotal = lines.reduce(
    (sum, line) => sum + line.product.price * line.qty,
    0
  );
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT;
  const total = subtotal + shipping;

  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_SECRET;

  if (!clientId || !secret) {
    return NextResponse.json({ error: "payment_not_configured" }, { status: 503 });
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
            reference_id: "lemonlacepen",
            description: `Lemonlacepen — ${lines.length} line(s)`,
            amount: {
              currency_code: "EUR",
              value: total.toFixed(2),
              breakdown: {
                item_total: { currency_code: "EUR", value: subtotal.toFixed(2) },
                shipping: { currency_code: "EUR", value: shipping.toFixed(2) },
              },
            },
            items: lines.map((line) => ({
              name: line.product.name.slice(0, 127),
              quantity: String(line.qty),
              unit_amount: {
                currency_code: "EUR",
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

    return NextResponse.json({ approveUrl, orderId: order.id, total });
  } catch {
    return NextResponse.json({ error: "paypal_unreachable" }, { status: 502 });
  }
}
