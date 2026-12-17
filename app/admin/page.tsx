"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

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

/** 按订单自身币种显示金额，避免新旧订单混淆 */
function money(amount: number, currency: string) {
  const symbol = currency === "EUR" ? "€" : currency === "USD" ? "$" : `${currency} `;
  return symbol + Number(amount).toFixed(2);
}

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

export default function AdminPage() {
  const [auth, setAuth] = useState<"checking" | "out" | "in">("checking");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [stock, setStock] = useState<StockRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [returns, setReturns] = useState<ReturnRow[]>([]);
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

  const load = useCallback(async () => {
    const response = await fetch("/api/admin/stock", { cache: "no-store" });
    if (response.status === 401) {
      setAuth("out");
      return;
    }
    if (!response.ok) {
      setAuth("in");
      setMessage("读取库存失败，请刷新重试。");
      return;
    }
    const data = (await response.json()) as {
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
    setAuth("in");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    if (response.ok) {
      setPassword("");
      setMessage("");
      await load();
      return;
    }
    if (response.status === 503) {
      setMessage("后台密码尚未配置：请在 Cloudflare 环境变量中添加 ADMIN_PASSWORD。");
      return;
    }
    setMessage("密码不对。");
  }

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
      setMessage("退货已登记。");
      setReturnForm({ orderId: "", sku: "", qty: "1", condition: "resale", note: "" });
      await load();
      return;
    }
    setMessage("登记失败，请检查订单号和商品。");
  }

  if (auth === "checking") {
    return (
      <section className="section">
        <div className="container">
          <p>Loading…</p>
        </div>
      </section>
    );
  }

  if (auth === "out") {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 460 }}>
          <h1 className="h2" style={{ marginBottom: 20 }}>
            Studio admin
          </h1>
          <form onSubmit={login} style={{ display: "grid", gap: 12 }}>
            <input
              className="field"
              type="password"
              placeholder="Admin password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button type="submit" className="btn btn--solid">
              Enter
            </button>
            {message && <p className="notes__message">{message}</p>}
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container">
        <h1 className="h2" style={{ marginBottom: 8 }}>
          Studio admin
        </h1>
        <p style={{ fontSize: 13, color: "#7a6a70", marginBottom: 24 }}>
          可售 = 在库 − 15 分钟内未付款订单占用。低库存阈值用于标红提醒。
        </p>

        {message && <p className="notes__message" style={{ marginBottom: 16 }}>{message}</p>}

        <h2 style={{ fontSize: 18, margin: "28px 0 12px" }}>Inventory</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid rgba(99,43,61,0.2)" }}>
                <th style={{ padding: "8px 6px" }}>SKU</th>
                <th style={{ padding: "8px 6px" }}>在库</th>
                <th style={{ padding: "8px 6px" }}>占用</th>
                <th style={{ padding: "8px 6px" }}>可售</th>
                <th style={{ padding: "8px 6px" }}>预警阈值</th>
                <th style={{ padding: "8px 6px" }}>操作</th>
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
                  <tr key={row.sku} style={{ borderBottom: "1px solid rgba(99,43,61,0.1)" }}>
                    <td style={{ padding: "8px 6px" }}>{row.sku}</td>
                    <td style={{ padding: "8px 6px" }}>
                      <input
                        className="field"
                        type="number"
                        min={0}
                        style={{ width: 80, padding: "6px 10px" }}
                        value={current.onHand}
                        onChange={(event) =>
                          setDraft((prev) => ({
                            ...prev,
                            [row.sku]: { ...current, onHand: event.target.value },
                          }))
                        }
                      />
                    </td>
                    <td style={{ padding: "8px 6px" }}>{row.held}</td>
                    <td
                      style={{
                        padding: "8px 6px",
                        fontWeight: 500,
                        color: low ? "#8f2f45" : "inherit",
                      }}
                    >
                      {row.available}
                      {low ? " · low" : ""}
                    </td>
                    <td style={{ padding: "8px 6px" }}>
                      <input
                        className="field"
                        type="number"
                        min={0}
                        style={{ width: 70, padding: "6px 10px" }}
                        value={current.lowStockAt}
                        onChange={(event) =>
                          setDraft((prev) => ({
                            ...prev,
                            [row.sku]: { ...current, lowStockAt: event.target.value },
                          }))
                        }
                      />
                    </td>
                    <td style={{ padding: "8px 6px" }}>
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: "6px 14px", fontSize: 12 }}
                        onClick={() => saveStock(row.sku)}
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                );
              })}
              {stock.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 16 }}>
                    还没有库存记录。先执行建表与初始化 SQL。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <h2 style={{ fontSize: 18, margin: "36px 0 12px" }}>Log a return</h2>
        <form
          onSubmit={submitReturn}
          style={{ display: "grid", gap: 10, maxWidth: 560 }}
        >
          <input
            className="field"
            placeholder="Order ID, e.g. LMP-20261217-H5ZD"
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
            <option value="">Select a SKU</option>
            {stock.map((row) => (
              <option key={row.sku} value={row.sku}>
                {row.sku}
              </option>
            ))}
          </select>
          <input
            className="field"
            type="number"
            min={1}
            placeholder="Quantity"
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
            placeholder="Note (optional)"
            value={returnForm.note}
            onChange={(event) =>
              setReturnForm((prev) => ({ ...prev, note: event.target.value }))
            }
          />
          <button type="submit" className="btn btn--solid">
            Record return
          </button>
        </form>

        <h2 style={{ fontSize: 18, margin: "36px 0 12px" }}>Recent returns</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid rgba(99,43,61,0.2)" }}>
                <th style={{ padding: "8px 6px" }}>Order</th>
                <th style={{ padding: "8px 6px" }}>SKU</th>
                <th style={{ padding: "8px 6px" }}>Qty</th>
                <th style={{ padding: "8px 6px" }}>Condition</th>
                <th style={{ padding: "8px 6px" }}>When (Beijing)</th>
              </tr>
            </thead>
            <tbody>
              {returns.map((row) => (
                <tr key={row.id} style={{ borderBottom: "1px solid rgba(99,43,61,0.1)" }}>
                  <td style={{ padding: "8px 6px" }}>{row.order_id}</td>
                  <td style={{ padding: "8px 6px" }}>{row.sku}</td>
                  <td style={{ padding: "8px 6px" }}>{row.qty}</td>
                  <td style={{ padding: "8px 6px" }}>
                    {CONDITION_LABEL[row.condition] ?? row.condition}
                  </td>
                  <td style={{ padding: "8px 6px" }}>{row.created_at}</td>
                </tr>
              ))}
              {returns.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: 16 }}>
                    还没有退货记录。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <h2 style={{ fontSize: 18, margin: "36px 0 12px" }}>Recent orders</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid rgba(99,43,61,0.2)" }}>
                <th style={{ padding: "8px 6px" }}>Order</th>
                <th style={{ padding: "8px 6px" }}>Email</th>
                <th style={{ padding: "8px 6px" }}>Total</th>
                <th style={{ padding: "8px 6px" }}>Status</th>
                <th style={{ padding: "8px 6px" }}>When (Beijing)</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((row) => (
                <tr key={row.id} style={{ borderBottom: "1px solid rgba(99,43,61,0.1)" }}>
                  <td style={{ padding: "8px 6px" }}>{row.id}</td>
                  <td style={{ padding: "8px 6px" }}>{row.email}</td>
                  <td style={{ padding: "8px 6px" }}>{money(row.total, row.currency)}</td>
                  <td style={{ padding: "8px 6px" }}>{row.status}</td>
                  <td style={{ padding: "8px 6px" }}>{row.created_at}</td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: 16 }}>
                    还没有订单。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
