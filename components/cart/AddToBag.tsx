"use client";

import { useCart, type CartInput } from "./CartProvider";

/** 商品页的加入购物袋按钮：加入后自动打开购物袋抽屉 */
export default function AddToBag({
  item,
  label = "Add to bag",
}: {
  item: CartInput;
  label?: string;
}) {
  const { add } = useCart();

  return (
    <button type="button" className="btn btn--solid" onClick={() => add(item)}>
      {label}
    </button>
  );
}
