"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/catalog";
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_COUNTRIES,
  SHIPPING_FLAT,
} from "@/lib/shop";

export default function CheckoutPage() {
  const { items, subtotal } = useCart();
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    email: "",
    firstName: "",
    lastName: "",
    address: "",
    postal: "",
    city: "",
    state: "",
    country: "US",
    consent: false,
  });

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT;
  const total = items.length > 0 ? subtotal + shipping : 0;

  const update = (key: keyof typeof form, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map(({ slug, category, qty }) => ({ slug, category, qty })),
          customer: form,
        }),
      });
      const data = await response.json();

      if (response.ok && data.approveUrl) {
        window.location.href = data.approveUrl;
        return;
      }

      if (response.status === 503) {
        setMessage(
          "Payment is not connected yet. The bag is saved — Studio Notes members are told the moment checkout opens."
        );
      } else if (data.error === "empty_cart") {
        setMessage("Your bag is empty.");
      } else {
        setMessage("Something went wrong. Please try again.");
      }
      setStatus("error");
    } catch {
      setMessage("Network error. Please try again.");
      setStatus("error");
    }
  }

  if (items.length === 0) {
    return (
      <section className="section">
        <div className="container" style={{ textAlign: "center" }}>
          <p className="eyebrow eyebrow--plain" style={{ justifyContent: "center" }}>
            Checkout
          </p>
          <h1 className="h2" style={{ margin: "18px auto 16px" }}>
            Your bag is empty.
          </h1>
          <Link href="/shop" className="btn btn--solid" style={{ marginTop: 12 }}>
            Browse the shop
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/shop">Shop</Link>
          <span>/</span>
          <span>Checkout</span>
        </nav>

        <h1 className="h2" style={{ marginBottom: "clamp(24px, 3vw, 40px)" }}>
          Checkout
        </h1>

        <div className="checkout">
          <form className="checkout__form" onSubmit={onSubmit}>
            <fieldset className="fieldset">
              <legend className="fieldset__legend">Contact</legend>
              <input
                className="field"
                type="email"
                required
                placeholder="Email address"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset__legend">Shipping address</legend>
              <div className="field-row">
                <input
                  className="field"
                  required
                  placeholder="First name"
                  value={form.firstName}
                  onChange={(e) => update("firstName", e.target.value)}
                />
                <input
                  className="field"
                  required
                  placeholder="Last name"
                  value={form.lastName}
                  onChange={(e) => update("lastName", e.target.value)}
                />
              </div>
              <input
                className="field"
                required
                placeholder="Street and number"
                value={form.address}
                onChange={(e) => update("address", e.target.value)}
              />
              <div className="field-row">
                <input
                  className="field"
                  required
                  placeholder="City"
                  value={form.city}
                  onChange={(e) => update("city", e.target.value)}
                />
                <input
                  className="field"
                  required={["US", "CA", "AU"].includes(form.country)}
                  placeholder="State / Region"
                  value={form.state}
                  onChange={(e) => update("state", e.target.value)}
                />
              </div>
              <div className="field-row">
                <input
                  className="field"
                  required
                  placeholder="ZIP / Postal code"
                  value={form.postal}
                  onChange={(e) => update("postal", e.target.value)}
                />
                <select
                  className="field"
                  value={form.country}
                  onChange={(e) => update("country", e.target.value)}
                >
                  {SHIPPING_COUNTRIES.map((country) => (
                    <option key={country.code} value={country.code}>
                      {country.name}
                    </option>
                  ))}
                </select>
              </div>
            </fieldset>

            <label className="consent">
              <input
                type="checkbox"
                required
                checked={form.consent}
                onChange={(e) => update("consent", e.target.checked)}
              />
              <span>
                I agree to the{" "}
                <Link href="/legal#terms" style={{ textDecoration: "underline" }}>
                  terms
                </Link>{" "}
                and the 14-day right of withdrawal.
              </span>
            </label>

            <button
              type="submit"
              className="btn btn--solid checkout__submit"
              disabled={status === "sending"}
            >
              {status === "sending" ? "Redirecting…" : `Continue to payment · ${formatPrice(total)}`}
            </button>

            {message && <p className="checkout__message">{message}</p>}

            <p className="checkout__fine">
              Shipping {shipping === 0 ? "included" : formatPrice(shipping)} ·
              Dispatched from our studio within two working days.
            </p>
          </form>

          <aside className="checkout__summary">
            <h2 className="checkout__summary-title">Order summary</h2>
            <ul className="summary-list">
              {items.map((item) => (
                <li key={item.slug}>
                  <span className={`summary-list__thumb art ${item.art}`} aria-hidden="true" />
                  <span className="summary-list__body">
                    <span className="summary-list__name">{item.name}</span>
                    <span className="summary-list__qty">Qty {item.qty}</span>
                  </span>
                  <span className="summary-list__price">
                    {formatPrice(item.price * item.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="summary-total">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className="summary-total">
              <span>Shipping</span>
              <span>{shipping === 0 ? "Free" : formatPrice(shipping)}</span>
            </div>
            <div className="summary-total summary-total--grand">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
