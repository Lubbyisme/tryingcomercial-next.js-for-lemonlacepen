"use client";

import { useCart } from "./CartProvider";

/** 页头购物袋按钮，显示件数角标 */
export default function CartButton() {
  const { count, setOpen } = useCart();

  return (
    <button
      type="button"
      className="bag"
      aria-label={`Open bag, ${count} ${count === 1 ? "item" : "items"}`}
      onClick={() => setOpen(true)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          d="M6 8h12l1 12H5L6 8Zm3 0V6a3 3 0 0 1 6 0v2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {count > 0 && <span className="bag__count">{count}</span>}
    </button>
  );
}
