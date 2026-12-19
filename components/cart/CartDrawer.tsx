"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";
import { formatPrice } from "@/lib/catalog";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/shop";

export default function CartDrawer() {
  const { items, count, subtotal, open, setOpen, setQty, remove } = useCart();

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  return (
    <div className="drawer" data-open={open} aria-hidden={!open}>
      <button
        type="button"
        className="drawer__scrim"
        aria-label="Close bag"
        tabIndex={open ? 0 : -1}
        onClick={() => setOpen(false)}
      />

      <aside className="drawer__panel" role="dialog" aria-label="Shopping bag">
        <header className="drawer__head">
          <span className="drawer__title">
            Bag <em>({count})</em>
          </span>
          <button
            type="button"
            className="drawer__close"
            aria-label="Close bag"
            onClick={() => setOpen(false)}
          >
            ×
          </button>
        </header>

        {items.length === 0 ? (
          <div className="drawer__empty">
            <p>Your bag is empty.</p>
            <Link href="/shop" className="link-underline" onClick={() => setOpen(false)}>
              Browse the shop
            </Link>
          </div>
        ) : (
          <>
            <ul className="drawer__list">
              {items.map((item) => (
                <li className="line" key={item.sku}>
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="line__thumb line__thumb--image" src={item.image} alt="" />
                  ) : (
                    <div className={`line__thumb art ${item.art}`} aria-hidden="true" />
                  )}
                  <div className="line__body">
                    <Link
                      href={`/shop/${item.category}/${item.slug}`}
                      className="line__name"
                      onClick={() => setOpen(false)}
                    >
                      {item.name}
                    </Link>
                    {item.variantLabel && item.variantLabel !== "Standard" && (
                      <span className="cart-item__variant">{item.variantLabel}</span>
                    )}
                    <span className="line__price">{formatPrice(item.price)}</span>
                    <div className="line__qty">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => setQty(item.sku, item.qty - 1)}
                      >
                        −
                      </button>
                      <span>{item.qty}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => setQty(item.sku, Math.min(99, item.qty + 1))}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="line__remove"
                        onClick={() => remove(item.sku)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="drawer__foot">
              <div className="drawer__progress">
                <span>
                  {remaining > 0
                    ? `Add ${formatPrice(remaining)} for free shipping`
                    : "Free shipping unlocked"}
                </span>
                <span className="drawer__bar">
                  <span style={{ width: `${progress}%` }} />
                </span>
              </div>

              <div className="drawer__total">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <p className="drawer__note">
                Shipping and U.S. sales tax are calculated at checkout based on your address.
              </p>

              <Link
                href="/checkout"
                className="btn btn--solid drawer__checkout"
                onClick={() => setOpen(false)}
              >
                Checkout
              </Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
