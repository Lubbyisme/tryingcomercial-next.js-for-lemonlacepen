"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** 加入购物袋所需的最小商品信息；sku 是多规格库存与结账的稳定键 */
export type CartInput = {
  sku: string;
  slug: string;
  category: string;
  name: string;
  price: number;
  art: string;
  variantLabel?: string;
  image?: string | null;
};

export type CartItem = CartInput & { qty: number };

type StoredCartItem = Partial<CartItem> & {
  slug: string;
  category: string;
  qty: number;
};

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotal: number;
  open: boolean;
  setOpen: (value: boolean) => void;
  add: (item: CartInput, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "llp-cart";

const CartContext = createContext<CartContextValue | null>(null);

function normalizeStoredItem(raw: StoredCartItem): CartItem | null {
  if (!raw?.slug || !raw?.category) return null;
  const sku =
    typeof raw.sku === "string" && raw.sku
      ? raw.sku
      : `${raw.category}/${raw.slug}`;
  const price = Number(raw.price);
  return {
    sku,
    slug: raw.slug,
    category: raw.category,
    name: String(raw.name ?? raw.slug),
    price: Number.isFinite(price) ? price : 0,
    art: String(raw.art ?? "art--paper"),
    variantLabel: raw.variantLabel ? String(raw.variantLabel) : undefined,
    image: raw.image ? String(raw.image) : null,
    qty: Math.max(1, Math.min(99, Math.floor(Number(raw.qty) || 1))),
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  // 首次挂载时从本地存储恢复；旧购物车没有 sku，映射到历史默认 SKU 并合并。
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredCartItem[];
        if (Array.isArray(parsed)) {
          const merged = new Map<string, CartItem>();
          for (const entry of parsed) {
            const item = normalizeStoredItem(entry);
            if (!item) continue;
            const existing = merged.get(item.sku);
            if (existing) {
              existing.qty = Math.min(99, existing.qty + item.qty);
            } else {
              merged.set(item.sku, item);
            }
          }
          setItems([...merged.values()]);
        }
      }
    } catch {
      /* 隐私模式或损坏数据，忽略即可 */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* 写入失败不影响使用 */
    }
  }, [items, ready]);

  // 抽屉打开时锁滚动
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const add = useCallback((item: CartInput, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((entry) => entry.sku === item.sku);
      if (existing) {
        return prev.map((entry) =>
          entry.sku === item.sku
            ? { ...entry, qty: Math.min(99, entry.qty + qty) }
            : entry
        );
      }
      return [...prev, { ...item, qty }];
    });
    setOpen(true);
  }, []);

  const setQty = useCallback((sku: string, qty: number) => {
    setItems((prev) =>
      prev
        .map((entry) => (entry.sku === sku ? { ...entry, qty } : entry))
        .filter((entry) => entry.qty > 0)
    );
  }, []);

  const remove = useCallback((sku: string) => {
    setItems((prev) => prev.filter((entry) => entry.sku !== sku));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, entry) => sum + entry.qty, 0);
    const subtotal = items.reduce((sum, entry) => sum + entry.price * entry.qty, 0);
    return { items, count, subtotal, open, setOpen, add, setQty, remove, clear };
  }, [items, open, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
