"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/catalog";
import {
  FREE_SHIPPING_THRESHOLD,
  SHIPPING_COUNTRIES,
  SHIPPING_FLAT,
} from "@/lib/shop";

type Quote = {
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  taxMode?: "us" | "not_applicable" | string;
  importDutiesNote?: boolean;
  taxJurisdiction?: string;
  taxRate?: number;
};

const EU_UK = new Set([
  "GB",
  "IE",
  "PL",
  "DE",
  "FR",
  "NL",
  "BE",
  "AT",
  "IT",
  "ES",
  "SE",
  "DK",
  "CZ",
  "SK",
  "PT",
  "FI",
]);

function taxErrorMessage(error: string, details?: Record<string, unknown>) {
  if (error === "tax_not_configured") {
    return "Sales tax is not available yet. Please contact hello@lemonlacepen.com before placing a U.S. order.";
  }
  if (error === "invalid_address") {
    const invalid = Array.isArray(details?.invalid) ? details.invalid : [];
    const missing = Array.isArray(details?.missing) ? details.missing : [];
    if (invalid.includes("state")) return "Please enter a valid U.S. state (2-letter code or full name).";
    if (invalid.includes("postal")) return "Please enter a valid 5-digit U.S. ZIP code.";
    if (missing.includes("state") || missing.includes("postal")) {
      return "Enter your U.S. state and ZIP code to calculate tax.";
    }
    return "Please check your city, state and ZIP code.";
  }
  if (error === "tax_provider_error") {
    return "We could not verify sales tax for this address. Please check the address and try again.";
  }
  if (error === "insufficient_stock") {
    return "Some items no longer have enough available stock. Please update your bag.";
  }
  return "We could not calculate checkout totals. Please try again.";
}

export default function CheckoutPage() {
  const { items, subtotal } = useCart();
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [message, setMessage] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteState, setQuoteState] = useState<"idle" | "loading" | "error">("idle");
  const [quoteError, setQuoteError] = useState("");
  const requestSeq = useRef(0);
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

  const fallbackShipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT;
  const shipping = quote?.shipping ?? fallbackShipping;
  const tax = quote?.tax ?? 0;
  const total = quote?.total ?? (items.length > 0 ? subtotal + fallbackShipping : 0);
  const isUs = form.country === "US";
  const isEuUk = EU_UK.has(form.country);

  const quoteReady = useMemo(() => {
    if (items.length === 0) return false;
    if (!form.country) return false;
    if (isUs) return Boolean(form.state.trim() && form.postal.trim());
    return true;
  }, [items.length, form.country, isUs, form.state, form.postal]);

  const update = (key: keyof typeof form, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === "country" || key === "state" || key === "postal" || key === "city" || key === "address") {
      setQuote(null);
    }
  };

  useEffect(() => {
    if (!quoteReady) {
      setQuote(null);
      setQuoteState("idle");
      setQuoteError("");
      return;
    }

    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    setQuoteState("loading");
    setQuoteError("");

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/checkout/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: items.map((item) => ({
              sku: item.sku,
              slug: item.slug,
              category: item.category,
              qty: item.qty,
            })),
            customer: {
              country: form.country,
              state: form.state,
              postal: form.postal,
              city: form.city,
              address: form.address,
            },
          }),
        });
        const data = await response.json();
        if (seq !== requestSeq.current) return;

        if (!response.ok) {
          setQuote(null);
          setQuoteState("error");
          setQuoteError(
            taxErrorMessage(data.error, {
              ...(data.details ?? {}),
              missing: data.missing ?? data.details?.missing,
              invalid: data.invalid ?? data.details?.invalid,
            })
          );
          return;
        }

        if (Array.isArray(data.availabilityErrors) && data.availabilityErrors.length > 0) {
          const issue = data.availabilityErrors[0];
          setQuoteError(
            `Only ${issue.available ?? 0} available for ${issue.sku ?? "an item"}. Please update your bag.`
          );
        }

        setQuote(data as Quote);
        setQuoteState("idle");
      } catch {
        if (seq !== requestSeq.current) return;
        setQuote(null);
        setQuoteState("error");
        setQuoteError("Network error while calculating totals.");
      }
    }, 420);

    return () => window.clearTimeout(timer);
  }, [
    quoteReady,
    items,
    form.country,
    form.state,
    form.postal,
    form.city,
    form.address,
  ]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            sku: item.sku,
            slug: item.slug,
            category: item.category,
            variantLabel: item.variantLabel,
            qty: item.qty,
          })),
          customer: form,
        }),
      });
      const data = await response.json();

      if (response.ok && data.approveUrl) {
        window.location.href = data.approveUrl;
        return;
      }

      if (response.status === 503 && data.error === "payment_not_configured") {
        setMessage(
          "Payment is not connected yet. The bag is saved — please check back soon or contact us."
        );
      } else if (data.error === "empty_cart") {
        setMessage("Your bag is empty.");
      } else if (data.error === "tax_not_configured" || data.error === "tax_provider_error") {
        setMessage(taxErrorMessage(data.error, data.details));
      } else if (data.error === "insufficient_stock") {
        setMessage(
          `Only ${data.available ?? 0} available for ${data.sku ?? "one item"}. Please adjust your bag.`
        );
      } else {
        setMessage(data.message || "Something went wrong. Please try again.");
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
                  placeholder={isUs ? "ZIP code" : "ZIP / Postal code"}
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
                {isEuUk ? (
                  <>
                    I agree to the{" "}
                    <Link href="/legal#terms" style={{ textDecoration: "underline" }}>
                      terms
                    </Link>{" "}
                    and understand the 14-day right of withdrawal for eligible items,
                    subject to exceptions such as opened mystery boxes.
                  </>
                ) : (
                  <>
                    I agree to the{" "}
                    <Link href="/legal#terms" style={{ textDecoration: "underline" }}>
                      terms
                    </Link>{" "}
                    and{" "}
                    <Link href="/legal#returns" style={{ textDecoration: "underline" }}>
                      return policy
                    </Link>
                    .
                    {!isUs &&
                      " I understand import duties or local taxes may be collected by the carrier."}
                  </>
                )}
              </span>
            </label>

            <button
              type="submit"
              className="btn btn--solid checkout__submit"
              disabled={status === "sending" || (isUs && quoteState === "loading")}
            >
              {status === "sending"
                ? "Redirecting…"
                : quoteState === "loading"
                  ? "Calculating totals…"
                  : `Continue to payment · ${formatPrice(total)}`}
            </button>

            {quoteError && (
              <p className="checkout__message" role="alert">
                {quoteError}
              </p>
            )}
            {message && (
              <p className="checkout__message" role="alert">
                {message}
              </p>
            )}

            <p className="checkout__fine">
              Shipping is {shipping === 0 ? "included" : formatPrice(shipping)}.
              Handling times are shown on each product page; delivery estimates
              begin after handover to the carrier.
            </p>
            {!isUs && (
              <p className="checkout__fine">
                International orders may incur customs duties, import VAT or
                carrier processing fees set by the destination country.
              </p>
            )}
          </form>

          <aside className="checkout__summary">
            <h2 className="checkout__summary-title">Order summary</h2>
            <ul className="summary-list">
              {items.map((item) => (
                <li key={item.sku}>
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="summary-list__thumb summary-list__thumb--image"
                      src={item.image}
                      alt=""
                    />
                  ) : (
                    <span className={`summary-list__thumb art ${item.art}`} aria-hidden="true" />
                  )}
                  <span className="summary-list__body">
                    <span className="summary-list__name">{item.name}</span>
                    {item.variantLabel && item.variantLabel !== "Standard" && (
                      <span className="cart-item__variant">{item.variantLabel}</span>
                    )}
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
              <span>{formatPrice(quote?.subtotal ?? subtotal)}</span>
            </div>
            <div className="summary-total">
              <span>Shipping</span>
              <span>
                {quoteState === "loading"
                  ? "…"
                  : shipping === 0
                    ? "Free"
                    : formatPrice(shipping)}
              </span>
            </div>
            <div className="summary-total">
              <span>Sales tax</span>
              <span>
                {isUs
                  ? quote
                    ? formatPrice(tax)
                    : quoteState === "loading"
                      ? "…"
                      : "Enter state & ZIP"
                  : "Not applicable"}
              </span>
            </div>
            {quote?.taxJurisdiction && tax > 0 && (
              <p className="checkout__tax-note">{quote.taxJurisdiction}</p>
            )}
            <div className="summary-total summary-total--grand">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
            {isUs && !quote && !quoteError && (
              <p className="checkout__fine">
                Enter your state and ZIP to calculate U.S. sales tax.
              </p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
