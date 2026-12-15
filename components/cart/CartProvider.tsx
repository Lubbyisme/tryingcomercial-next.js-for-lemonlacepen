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

/** 加入购物袋所需的最小商品信息 */
export type CartInput = {
  slug: string;
  category: string;
  name: string;
  price: number;
  art: string;
};

export type CartItem = CartInput & { qty: number };

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotal: number;
  open: boolean;
  setOpen: (value: boolean) => void;
  add: (item: CartInput, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "llp-cart";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  // 首次挂载时从本地存储恢复，避免 SSR 与服务端渲染不一致
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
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
      const existing = prev.find((entry) => entry.slug === item.slug);
      if (existing) {
        return prev.map((entry) =>
          entry.slug === item.slug ? { ...entry, qty: entry.qty + qty } : entry
        );
      }
      return [...prev, { ...item, qty }];
    });
    setOpen(true);
  }, []);

  const setQty = useCallback((slug: string, qty: number) => {
    setItems((prev) =>
      prev
        .map((entry) => (entry.slug === slug ? { ...entry, qty } : entry))
        .filter((entry) => entry.qty > 0)
    );
  }, []);

  const remove = useCallback((slug: string) => {
    setItems((prev) => prev.filter((entry) => entry.slug !== slug));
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
