"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { CatalogProduct } from "@/lib/product-types";
import { formatAdminMoney } from "@/lib/admin-labels";

type StockRow = {
  sku: string;
  onHand: number;
  held: number;
  available: number;
  lowStockAt: number;
};

type OrderRow = {
  id: string;
  email: string;
  total: number;
  currency: string;
  status: string;
  created_at: string;
};

type ReturnRow = {
  id: number;
  order_id: string;
  sku: string;
  qty: number;
  condition: string;
  restocked: number;
  created_at: string;
};

const CONDITION_LABEL: Record<string, string> = {
  resale: "可再售 · 回库",
  repack: "需换包装 · 回库",
  writeoff: "报废 · 不回库",
};

function money(amount: number, currency: string) {
  return formatAdminMoney(amount, currency);
}

export default function OperationsPanels({
  tab,
  onUnauthorized,
}: {
  tab: "inventory" | "orders" | "returns";
  onUnauthorized: () => void;
}) {
  const [stock, setStock] = useState<StockRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<
    Record<string, { onHand: string; lowStockAt: string }>
  >({});
  const [returnForm, setReturnForm] = useState({
    orderId: "",
    sku: "",
    qty: "1",
    condition: "resale",
    note: "",
  });

  const skuLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of products) {
      for (const variant of product.variants) {
        map.set(
          variant.sku,
          `${product.name} · ${variant.label || "Standard"}（${variant.sku}）`
        );
      }
    }
    return map;
  }, [products]);

  const load = useCallback(async () => {
    const [stockResponse, productResponse] = await Promise.all([
      fetch("/api/admin/stock", { cache: "no-store" }),
      fetch("/api/admin/products", { cache: "no-store" }),
    ]);

    if (stockResponse.status === 401 || productResponse.status === 401) {
      onUnauthorized();
      return;
    }

    if (stockResponse.ok) {
      const data = (await stockResponse.json()) as {
        stock?: StockRow[];
        orders?: OrderRow[];
        returns?: ReturnRow[];
      };
      const rows = data.stock ?? [];
      setStock(rows);
      setOrders(data.orders ?? []);
      setReturns(data.returns ?? []);
      setDraft(
        Object.fromEntries(
          rows.map((row) => [
            row.sku,
            { onHand: String(row.onHand), lowStockAt: String(row.lowStockAt) },
          ])
        )
      );
    } else {
      setMessage("读取库存/订单失败，请确认 D1 表结构已初始化。");
    }

    if (productResponse.ok) {
      const productData = (await productResponse.json()) as {
        products?: CatalogProduct[];
      };
      setProducts(productData.products ?? []);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveStock(sku: string) {
    const row = draft[sku];
    if (!row) return;
    const response = await fetch("/api/admin/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku,
        onHand: Number(row.onHand),
        lowStockAt: Number(row.lowStockAt),
      }),
    });
    setMessage(response.ok ? `已更新 ${sku}` : "更新失败");
    if (response.ok) await load();
  }

  async function submitReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch("/api/admin/returns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: returnForm.orderId.trim(),
        sku: returnForm.sku,
        qty: Number(returnForm.qty),
        condition: returnForm.condition,
        note: returnForm.note,
      }),
    });

    if (response.ok) {
      setMessage("退货已登记，可售库存已按规则回补。");
      setReturnForm({
        orderId: "",
        sku: "",
        qty: "1",
        condition: "resale",
        note: "",
      });
      await load();
      return;
    }
    const data = await response.json().catch(() => ({}));
    setMessage(
      data?.error === "invalid_condition"
        ? "退货状态不正确。"
        : "登记失败，请检查订单号、SKU 和数量。"
    );
  }

  return (
    <div className="admin-operations">
      {message && (
        <p className="admin-notice" role="status">
          {message}
        </p>
      )}

      {tab === "inventory" && (
        <>
          <div className="admin-section-head">
            <div>
              <h2>库存盘点</h2>
              <p className="admin-muted">
                可售 = 在库 − 15 分钟内未付款订单占用；低库存阈值用于前台提醒。
              </p>
            </div>
            <button type="button" className="btn" onClick={load}>
              刷新
            </button>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>商品 / SKU</th>
                  <th>在库</th>
                  <th>占用</th>
                  <th>可售</th>
                  <th>预警阈值</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {stock.map((row) => {
                  const current = draft[row.sku] ?? {
                    onHand: String(row.onHand),
                    lowStockAt: String(row.lowStockAt),
                  };
                  const low = row.available <= row.lowStockAt;
                  return (
                    <tr key={row.sku}>
                      <td>
                        <strong className="notranslate" translate="no">
                          {skuLabels.get(row.sku) ?? row.sku}
                        </strong>
                        {!skuLabels.has(row.sku) && (
                          <span
                            className="admin-muted notranslate"
                            translate="no"
                          >
                            {row.sku}
                          </span>
                        )}
                      </td>
                      <td>
                        <input
                          className="field admin-stock-input"
                          type="number"
                          min={0}
                          value={current.onHand}
                          onChange={(event) =>
                            setDraft((prev) => ({
                              ...prev,
                              [row.sku]: {
                                ...current,
                                onHand: event.target.value,
                              },
                            }))
                          }
                        />
                      </td>
                      <td>{row.held}</td>
                      <td className={low ? "admin-stock-low" : ""}>
                        <strong>{row.available}</strong>
                        {low ? " · low" : ""}
                      </td>
                      <td>
                        <input
                          className="field admin-stock-input"
                          type="number"
                          min={0}
                          value={current.lowStockAt}
                          onChange={(event) =>
                            setDraft((prev) => ({
                              ...prev,
                              [row.sku]: {
                                ...current,
                                lowStockAt: event.target.value,
                              },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn admin-edit-btn"
                          onClick={() => saveStock(row.sku)}
                        >
                          保存
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {stock.length === 0 && (
              <div className="admin-empty">
                <p>还没有库存记录。请先完成商品迁移或新增商品。</p>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "returns" && (
        <div className="admin-returns-grid">
          <section className="admin-card-form">
            <h2>登记退货</h2>
            <form onSubmit={submitReturn} className="admin-form-stack">
              <input
                className="field"
                placeholder="Order ID，例如 LMP-20261217-H5ZD"
                value={returnForm.orderId}
                onChange={(event) =>
                  setReturnForm((prev) => ({ ...prev, orderId: event.target.value }))
                }
                required
              />
              <select
                className="field"
                value={returnForm.sku}
                onChange={(event) =>
                  setReturnForm((prev) => ({ ...prev, sku: event.target.value }))
                }
                required
              >
                <option value="">选择商品 / SKU</option>
                {stock.map((row) => (
                  <option key={row.sku} value={row.sku}>
                    {skuLabels.get(row.sku) ?? row.sku}
                  </option>
                ))}
              </select>
              <input
                className="field"
                type="number"
                min={1}
                placeholder="数量"
                value={returnForm.qty}
                onChange={(event) =>
                  setReturnForm((prev) => ({ ...prev, qty: event.target.value }))
                }
                required
              />
              <select
                className="field"
                value={returnForm.condition}
                onChange={(event) =>
                  setReturnForm((prev) => ({ ...prev, condition: event.target.value }))
                }
              >
                {Object.entries(CONDITION_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                className="field"
                placeholder="备注（可选）"
                value={returnForm.note}
                onChange={(event) =>
                  setReturnForm((prev) => ({ ...prev, note: event.target.value }))
                }
              />
              <button type="submit" className="btn btn--solid">
                登记退货
              </button>
            </form>
          </section>

          <section className="admin-card-form">
            <h2>最近退货</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>订单</th>
                    <th>SKU</th>
                    <th>数量</th>
                    <th>状态</th>
                    <th>时间（北京）</th>
                  </tr>
                </thead>
                <tbody>
                  {returns.map((row) => (
                    <tr key={row.id}>
                      <td className="notranslate" translate="no">
                        {row.order_id}
                      </td>
                      <td className="notranslate" translate="no">
                        {row.sku}
                      </td>
                      <td>{row.qty}</td>
                      <td>{CONDITION_LABEL[row.condition] ?? row.condition}</td>
                      <td>{row.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {returns.length === 0 && <p className="admin-muted">还没有退货记录。</p>}
            </div>
          </section>
        </div>
      )}

      {tab === "orders" && (
        <>
          <div className="admin-section-head">
            <div>
              <h2>最近订单</h2>
              <p className="admin-muted">显示最近 30 笔订单；税额字段在税务服务接入后展示。</p>
            </div>
            <button type="button" className="btn" onClick={load}>
              刷新
            </button>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Email</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>时间（北京）</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((row) => (
                  <tr key={row.id}>
                    <td className="notranslate" translate="no">
                      {row.id}
                    </td>
                    <td>{row.email}</td>
                    <td className="notranslate" translate="no">
                      {money(row.total, row.currency)}
                    </td>
                    <td>
                      <span className={`admin-order-status is-${row.status}`}>
                        {row.status}
                      </span>
                    </td>
                    <td>{row.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {orders.length === 0 && (
              <div className="admin-empty">
                <p>还没有订单。PayPal 配置完成后，付款订单会在这里更新。</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
