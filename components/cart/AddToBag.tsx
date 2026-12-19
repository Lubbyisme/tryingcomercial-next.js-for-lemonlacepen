"use client";

import { useEffect, useState } from "react";
import { useCart, type CartInput } from "./CartProvider";

/** 商品页的加入购物袋按钮：根据实时库存显示仅剩数量或售罄 */
export default function AddToBag({
  item,
  label = "Add to bag",
}: {
  item: CartInput;
  label?: string;
}) {
  const { add } = useCart();
  const sku = item.sku;
  const [stock, setStock] = useState<{
    available: number;
    lowStockAt: number;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/inventory?skus=${encodeURIComponent(sku)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then(
        (data: {
          stock?: Record<string, { available: number; lowStockAt: number }>;
        }) => {
          if (!alive) return;
          const row = data.stock?.[sku];
          if (row) setStock({ available: row.available, lowStockAt: row.lowStockAt });
        }
      )
      .catch(() => {
        // 库存读不到时保持可购买，由结账接口兜底校验
      });
    return () => {
      alive = false;
    };
  }, [sku]);

  const soldOut = stock !== null && stock.available <= 0;
  const low =
    stock !== null && stock.available > 0 && stock.available <= stock.lowStockAt;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <button
        type="button"
        className="btn btn--solid"
        disabled={soldOut}
        style={soldOut ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
        onClick={() => add(item)}
      >
        {soldOut ? "Sold out" : label}
      </button>
      {low && (
        <p style={{ fontSize: 12, letterSpacing: "0.08em", color: "#8f2f45" }}>
          Only {stock?.available} left
        </p>
      )}
    </div>
  );
}
