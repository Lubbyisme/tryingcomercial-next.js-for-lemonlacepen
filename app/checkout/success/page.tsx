"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";

export default function CheckoutSuccessPage() {
  const { clear } = useCart();
  const [state, setState] = useState<"loading" | "done" | "error">("loading");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setState("error");
      return;
    }

    fetch("/api/checkout/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: token }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok && data.ok) {
          clear();
          setState("done");
        } else {
          setState("error");
        }
      })
      .catch(() => setState("error"));
    // 只在下单回跳时执行一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="section">
      <div className="container" style={{ textAlign: "center", maxWidth: 620 }}>
        <p className="eyebrow eyebrow--plain" style={{ justifyContent: "center" }}>
          Order
        </p>

        {state === "loading" && (
          <h1 className="h2" style={{ margin: "18px auto" }}>
            Confirming your payment…
          </h1>
        )}

        {state === "done" && (
          <>
            <h1 className="h2" style={{ margin: "18px auto 16px" }}>
              Thank you — your order is confirmed.
            </h1>
            <p className="lede" style={{ margin: "0 auto 26px" }}>
              A receipt is on its way to your inbox. Pieces are packed in tissue
              and ribbon, without plastic, and dispatched within two working days.
            </p>
            <Link href="/shop" className="btn btn--solid">
              Back to the shop
            </Link>
          </>
        )}

        {state === "error" && (
          <>
            <h1 className="h2" style={{ margin: "18px auto 16px" }}>
              We could not confirm this payment.
            </h1>
            <p className="lede" style={{ margin: "0 auto 26px" }}>
              Nothing has been charged twice. Write to hello@lemonlacepen.com with
              your order reference and we will sort it out the same day.
            </p>
            <Link href="/checkout" className="btn">
              Return to checkout
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
