"use client";

import { useEffect, useState, type FormEvent } from "react";
import ProductList from "@/components/admin/ProductList";
import OperationsPanels from "@/components/admin/OperationsPanels";

type Tab = "products" | "inventory" | "orders" | "returns";

const TABS: { id: Tab; label: string }[] = [
  { id: "products", label: "Products" },
  { id: "inventory", label: "Inventory" },
  { id: "orders", label: "Orders" },
  { id: "returns", label: "Returns" },
];

type ConfigStatus = {
  database: boolean;
  media: boolean;
  taxjar: boolean;
  paypal: boolean;
  siteUrl: boolean;
};

export default function AdminPage() {
  const [auth, setAuth] = useState<"checking" | "out" | "in">("checking");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<Tab>("products");
  const [config, setConfig] = useState<ConfigStatus | null>(null);

  useEffect(() => {
    const urlTab = new URLSearchParams(window.location.search).get("tab");
    if (urlTab && TABS.some((item) => item.id === urlTab)) {
      setTab(urlTab as Tab);
    }
    checkSession();
  }, []);

  async function checkSession() {
    try {
      const response = await fetch("/api/admin/session", { cache: "no-store" });
      if (response.status === 401) {
        setAuth("out");
        return;
      }
      if (!response.ok) {
        setAuth("in");
        return;
      }
      const data = (await response.json()) as { config?: ConfigStatus };
      setConfig(data.config ?? null);
      setAuth("in");
    } catch {
      setAuth("out");
    }
  }

  function changeTab(next: Tab) {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url.toString());
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    if (response.ok) {
      setPassword("");
      await checkSession();
      return;
    }
    if (response.status === 503) {
      setMessage("后台密码尚未配置：请在 Cloudflare 环境变量中添加 ADMIN_PASSWORD。");
      return;
    }
    if (response.status === 429) {
      setMessage("尝试次数过多，请 10 分钟后再试。");
      return;
    }
    setMessage("密码不对，请重试。");
  }

  async function logout() {
    await fetch("/api/admin/login", { method: "DELETE" });
    setAuth("out");
    setPassword("");
  }

  if (auth === "checking") {
    return (
      <section className="section admin-section">
        <div className="container admin-container">
          <p className="admin-muted">Loading admin…</p>
        </div>
      </section>
    );
  }

  if (auth === "out") {
    return (
      <section className="section admin-section">
        <div className="container admin-container">
          <div className="admin-login-card">
            <p className="eyebrow">Lemonlacepen Studio</p>
            <h1 className="admin-title">Admin sign in</h1>
            <form onSubmit={login} className="admin-form-stack">
              <label className="admin-field">
                <span>后台密码</span>
                <input
                  className="field"
                  type="password"
                  placeholder="ADMIN_PASSWORD"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                />
              </label>
              <button type="submit" className="btn btn--solid">
                Enter studio
              </button>
              {message && <p className="admin-field-error">{message}</p>}
            </form>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section admin-section">
      <div className="container admin-container">
        <header className="admin-header">
          <div>
            <p className="eyebrow">Lemonlacepen Studio</p>
            <h1 className="admin-title">商品与订单后台</h1>
          </div>
          <button type="button" className="btn admin-edit-btn" onClick={logout}>
            退出登录
          </button>
        </header>

        {config && (
          <div className="admin-config-row" aria-label="服务配置状态">
            <ConfigPill label="D1 数据库" ok={config.database} />
            <ConfigPill label="R2 图片" ok={config.media} />
            <ConfigPill label="TaxJar" ok={config.taxjar} />
            <ConfigPill label="PayPal" ok={config.paypal} />
            <ConfigPill label="站点 URL" ok={config.siteUrl} />
          </div>
        )}

        <nav className="admin-tabs" aria-label="后台导航">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-tab ${tab === item.id ? "is-active" : ""}`}
              onClick={() => changeTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {tab === "products" && <ProductList />}
        {tab === "inventory" && (
          <OperationsPanels tab="inventory" onUnauthorized={() => setAuth("out")} />
        )}
        {tab === "orders" && (
          <OperationsPanels tab="orders" onUnauthorized={() => setAuth("out")} />
        )}
        {tab === "returns" && (
          <OperationsPanels tab="returns" onUnauthorized={() => setAuth("out")} />
        )}
      </div>
    </section>
  );
}

function ConfigPill({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className={`admin-config-pill ${ok ? "is-ok" : "is-off"}`}>
      <i aria-hidden="true">{ok ? "●" : "○"}</i>
      {label}
      <span>{ok ? "已配置" : "待配置"}</span>
    </span>
  );
}
