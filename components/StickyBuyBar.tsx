"use client";

import { useCart, type CartInput } from "@/components/cart/CartProvider";

type Props = {
  item: CartInput;
  priceLabel: string;
  checkoutUrl?: string;
  disabled?: boolean;
  buttonLabel?: string;
};

/** 移动端吸底购买条：只在 ≤760px 显示，桌面端完全隐藏 */
export default function StickyBuyBar({
  item,
  priceLabel,
  checkoutUrl,
  disabled = false,
  buttonLabel = "Add to bag",
}: Props) {
  const { add, setOpen } = useCart();

  return (
    <>
      <div className="sticky-buy-spacer" aria-hidden="true" />
      <div className="sticky-buy">
        <div>
          <span className="sticky-buy__name">{item.name}</span>
          <span className="sticky-buy__price">{priceLabel}</span>
        </div>
        {checkoutUrl && !disabled ? (
          <a
            href={checkoutUrl}
            className="btn btn--solid btn--sm"
            rel="noopener noreferrer"
          >
            Buy now
          </a>
        ) : (
          <button
            type="button"
            className="btn btn--solid btn--sm"
            disabled={disabled}
            style={disabled ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
            onClick={() => {
              add(item);
              setOpen(true);
            }}
          >
            {buttonLabel}
          </button>
        )}
      </div>
    </>
  );
}
