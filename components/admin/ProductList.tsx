"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ADMIN_STATUS_LABEL,
  CATEGORY_OPTIONS,
  adminPriceLabel,
  categoryLabel,
} from "@/lib/admin-labels";
import {
  primaryImage,
  type CatalogProduct,
  type ProductStatus,
} from "@/lib/product-types";

type ListResponse = { products?: CatalogProduct[]; error?: string };

export default function ProductList() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [collection, setCollection] = useState("");
  const [savingId, setSavingId] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/products", { cache: "no-store" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (response.status === 503) {
        setError("数据库尚未配置（D1）。请先确认 Cloudflare 绑定和迁移。");
        setProducts([]);
        return;
      }
      const data = (await response.json()) as ListResponse;
      if (!response.ok) {
        setError("商品读取失败，请刷新或检查数据库迁移。");
        return;
      }
      setProducts(data.products ?? []);
    } catch {
      setError("网络异常，商品列表暂时无法读取。");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const collections = useMemo(
    () =>
      [
        ...new Set(
          products
            .map((product) => product.collection?.trim())
            .filter((value): value is string => Boolean(value))
        ),
      ].sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return products.filter((product) => {
      if (category && product.category !== category) return false;
      if (status && product.status !== status) return false;
      if (collection && product.collection !== collection) return false;
      if (!keyword) return true;
      return (
        product.name.toLowerCase().includes(keyword) ||
        product.slug.toLowerCase().includes(keyword) ||
        product.variants.some((variant) =>
          variant.sku.toLowerCase().includes(keyword)
        )
      );
    });
  }, [products, query, category, status, collection]);

  async function changeStatus(product: CatalogProduct, next: ProductStatus) {
    if (next === product.status) return;
    setSavingId(product.id);
    setNotice("");
    try {
      const response = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409 && data?.missing) {
          setNotice(
            `还不能上架「${product.name}」：请先进入编辑页补全资料与合规确认（${data.missing.join(", ")}）。`
          );
        } else {
          setNotice(data?.message || "状态更新失败，请进入编辑页检查。");
        }
        return;
      }
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? { ...item, status: next } : item))
      );
    } catch {
      setNotice("网络异常，状态未更新。");
    } finally {
      setSavingId("");
    }
  }

  return (
    <div className="admin-products">
      <div className="admin-toolbar">
        <div className="admin-filters">
          <input
            className="field admin-search"
            placeholder="搜索商品名、slug 或 SKU"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="搜索商品"
          />
          <select
            className="field admin-filter"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="按分类筛选"
          >
            <option value="">全部分类</option>
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            className="field admin-filter"
            value={collection}
            onChange={(event) => setCollection(event.target.value)}
            aria-label="按营销系列筛选"
          >
            <option value="">全部营销系列</option>
            {collections.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <select
            className="field admin-filter"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            aria-label="按状态筛选"
          >
            <option value="">全部状态</option>
            {Object.entries(ADMIN_STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <Link href="/admin/products/new" className="btn btn--solid admin-new-btn">
          + 新增商品
        </Link>
      </div>

      {notice && (
        <p className="admin-notice" role="status">
          {notice}
        </p>
      )}
      {error && <p className="admin-error">{error}</p>}
      {loading ? (
        <p className="admin-muted">正在读取商品…</p>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>商品 / SKU</th>
                  <th>分类 · 系列</th>
                  <th>价格</th>
                  <th>可售 / 在库</th>
                  <th>状态</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const image = primaryImage(product);
                  const firstSku = product.variants[0]?.sku;
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="admin-product-cell">
                          <div className="admin-thumb" aria-hidden="true">
                            {image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={image} alt="" />
                            ) : (
                              <span className={`art ${product.art}`} />
                            )}
                          </div>
                          <div className="admin-product-text">
                            <strong>{product.name}</strong>
                            {/* SKU 是稳定编码，禁止浏览器翻译改写成中文路径。 */}
                            <span translate="no" className="notranslate">
                              {firstSku}
                            </span>
                            {product.variants.length > 1 && (
                              <span className="admin-variant-count">
                                {product.variants.length} 个 SKU
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="admin-stack">
                          <span>{categoryLabel(product.category)}</span>
                          {product.collection && (
                            <span className="admin-chip">{product.collection}</span>
                          )}
                        </div>
                      </td>
                      <td className="admin-nowrap">
                        <span className="notranslate" translate="no">
                          {adminPriceLabel(product)}
                        </span>
                      </td>
                      <td className="admin-nowrap">
                        {typeof product.availableTotal === "number" ? (
                          <>
                            <strong>{product.availableTotal}</strong>
                            <span className="admin-muted"> / {product.stockTotal ?? 0}</span>
                          </>
                        ) : (
                          <span className="admin-muted">未同步</span>
                        )}
                      </td>
                      <td>
                        <select
                          className="field admin-status-select"
                          value={product.status}
                          disabled={savingId === product.id}
                          onChange={(event) =>
                            changeStatus(product, event.target.value as ProductStatus)
                          }
                          aria-label={`修改 ${product.name} 状态`}
                        >
                          {Object.entries(ADMIN_STATUS_LABEL).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <Link
                          className="btn admin-edit-btn"
                          href={`/admin/products/${encodeURIComponent(product.id)}/edit`}
                        >
                          编辑
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="admin-cards">
            {filtered.map((product) => {
              const image = primaryImage(product);
              return (
                <article className="admin-card" key={product.id}>
                  <div className="admin-card-head">
                    <div className="admin-thumb" aria-hidden="true">
                      {image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image} alt="" />
                      ) : (
                        <span className={`art ${product.art}`} />
                      )}
                    </div>
                    <div>
                      <strong>{product.name}</strong>
                      <span
                        className="admin-muted notranslate"
                        translate="no"
                      >
                        {product.variants[0]?.sku}
                      </span>
                    </div>
                  </div>
                  <div className="admin-card-grid">
                    <span className="notranslate" translate="no">
                      {adminPriceLabel(product)}
                    </span>
                    <span>
                      可售 {product.availableTotal ?? "—"} / 在库 {product.stockTotal ?? "—"}
                    </span>
                    <span>{categoryLabel(product.category)}</span>
                    {product.collection && (
                      <span className="admin-chip">{product.collection}</span>
                    )}
                  </div>
                  <div className="admin-card-actions">
                    <select
                      className="field"
                      value={product.status}
                      disabled={savingId === product.id}
                      onChange={(event) =>
                        changeStatus(product, event.target.value as ProductStatus)
                      }
                      aria-label={`修改 ${product.name} 状态`}
                    >
                      {Object.entries(ADMIN_STATUS_LABEL).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <Link
                      className="btn btn--solid"
                      href={`/admin/products/${encodeURIComponent(product.id)}/edit`}
                    >
                      编辑商品
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {filtered.length === 0 && !loading && (
            <div className="admin-empty">
              <p>没有符合筛选条件的商品。</p>
              <Link href="/admin/products/new" className="btn btn--solid">
                新增第一件商品
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
