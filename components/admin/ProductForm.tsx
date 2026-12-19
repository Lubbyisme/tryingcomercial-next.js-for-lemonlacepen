"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AGE_GRADE_OPTIONS,
  ART_OPTIONS,
  CATEGORY_OPTIONS,
} from "@/lib/admin-labels";
import { slugify } from "@/lib/product-validation";
import type { CatalogProduct, ProductImage } from "@/lib/product-types";

type VariantDraft = {
  clientKey: string;
  id?: string;
  existing: boolean;
  sku: string;
  label: string;
  options: Record<string, string>;
  price: string;
  onHand: string;
  lowStockAt: string;
  checkoutUrl: string;
  imageRef: string;
  active: boolean;
  skuTouched?: boolean;
  stockTouched?: boolean;
};

type AxisDraft = {
  name: string;
  values: string;
};

type SpecDraft = { label: string; value: string };

type FormState = {
  name: string;
  slug: string;
  category: string;
  collection: string;
  tag: string;
  summary: string;
  detailText: string;
  price: string;
  compareAtPrice: string;
  compareAtBasis: string;
  art: string;
  status: string;
  featured: boolean;
  checkoutUrl: string;
  seoTitle: string;
  seoDescription: string;
  countryOfOrigin: string;
  materials: string;
  weightOz: string;
  dimensions: string;
  handlingTime: string;
  preorderDate: string;
  ageGrade: string;
  warning: string;
  finalSale: boolean;
  taxCode: string;
  complianceConfirmed: boolean;
};

const EMPTY_FORM: FormState = {
  name: "",
  slug: "",
  category: "journals",
  collection: "First Collection",
  tag: "",
  summary: "",
  detailText: "",
  price: "",
  compareAtPrice: "",
  compareAtBasis: "",
  art: "art--pleat",
  status: "active",
  featured: false,
  checkoutUrl: "",
  seoTitle: "",
  seoDescription: "",
  countryOfOrigin: "China",
  materials: "",
  weightOz: "",
  dimensions: "",
  handlingTime: "",
  preorderDate: "",
  ageGrade: "general",
  warning: "",
  finalSale: false,
  taxCode: "",
  complianceConfirmed: false,
};

let keyCounter = 0;
function clientKey(prefix = "v") {
  keyCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${keyCounter}`;
}

function splitValues(value: string) {
  return [
    ...new Set(
      value
        .split(/[,，\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ];
}

function optionsSignature(options: Record<string, string>) {
  return Object.entries(options)
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("|");
}

function variantFromProduct(product: CatalogProduct): VariantDraft[] {
  return product.variants.map((variant) => ({
    clientKey: clientKey(),
    id: variant.id,
    existing: true,
    sku: variant.sku,
    label: variant.label,
    options: variant.options ?? {},
    price: variant.price === null || variant.price === undefined ? "" : String(variant.price),
    onHand:
      variant.stock?.onHand === undefined ? "" : String(variant.stock.onHand),
    lowStockAt: variant.stock?.lowStockAt ? String(variant.stock.lowStockAt) : "3",
    checkoutUrl: variant.checkoutUrl ?? "",
    imageRef: variant.imageRef ?? "",
    active: variant.active,
    skuTouched: true,
    // 打开页面时的库存只是快照；未手动修改就不回传，避免覆盖期间成交扣减或盘点调整。
    stockTouched: false,
  }));
}

function deriveAxes(variants: VariantDraft[]): AxisDraft[] {
  const names: string[] = [];
  const valuesByName = new Map<string, string[]>();
  for (const variant of variants) {
    for (const [name, value] of Object.entries(variant.options)) {
      if (!names.includes(name)) names.push(name);
      const list = valuesByName.get(name) ?? [];
      if (!list.includes(value)) list.push(value);
      valuesByName.set(name, list);
    }
  }
  return names.slice(0, 2).map((name) => ({
    name,
    values: (valuesByName.get(name) ?? []).join(", "),
  }));
}

function FieldError({ errors, name }: { errors: Record<string, string>; name: string }) {
  if (!errors[name]) return null;
  return (
    <p className="admin-field-error" role="alert">
      {errors[name]}
    </p>
  );
}

export default function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const isEdit = Boolean(productId);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [variants, setVariants] = useState<VariantDraft[]>([
    {
      clientKey: clientKey(),
      existing: false,
      sku: "journals/",
      label: "Standard",
      options: {},
      price: "",
      onHand: "",
      lowStockAt: "3",
      checkoutUrl: "",
      imageRef: "",
      active: true,
    },
  ]);
  const [axes, setAxes] = useState<AxisDraft[]>([]);
  const [specs, setSpecs] = useState<SpecDraft[]>([{ label: "", value: "" }]);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState<"" | "draft" | "save">("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [topMessage, setTopMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(productId));
  const [currentProduct, setCurrentProduct] = useState<CatalogProduct | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setDirty(true);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    if (!productId) return;
    let alive = true;
    (async () => {
      try {
        const response = await fetch(
          `/api/admin/products/${encodeURIComponent(productId)}`,
          { cache: "no-store" }
        );
        if (response.status === 401) {
          window.location.href = "/admin";
          return;
        }
        const data = (await response.json()) as { product?: CatalogProduct; error?: string };
        if (!response.ok || !data.product) {
          setTopMessage("商品读取失败，可能是数据库尚未初始化。请返回列表刷新或查看部署日志。");
          setLoading(false);
          return;
        }
        if (!alive) return;
        const product = data.product;
        setCurrentProduct(product);
        setForm({
          name: product.name,
          slug: product.slug,
          category: product.category,
          collection: product.collection ?? "",
          tag: product.tag ?? "",
          summary: product.summary ?? "",
          detailText: (product.detail ?? []).join("\n\n"),
          price: String(product.price ?? ""),
          compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : "",
          compareAtBasis: product.compareAtBasis ?? "",
          art: product.art ?? "art--paper",
          status: product.status,
          featured: Boolean(product.featured),
          checkoutUrl: product.checkoutUrl ?? "",
          seoTitle: product.seoTitle ?? "",
          seoDescription: product.seoDescription ?? "",
          countryOfOrigin: product.countryOfOrigin ?? "China",
          materials: product.materials ?? "",
          weightOz: product.weightOz ? String(product.weightOz) : "",
          dimensions: product.dimensions ?? "",
          handlingTime: product.handlingTime ?? "",
          preorderDate: product.preorderDate ?? "",
          ageGrade: product.ageGrade ?? "general",
          warning: product.warning ?? "",
          finalSale: Boolean(product.finalSale),
          taxCode: product.taxCode ?? "",
          complianceConfirmed: Boolean(product.complianceConfirmedAt),
        });
        const rows = variantFromProduct(product);
        setVariants(rows);
        setAxes(deriveAxes(rows));
        setSpecs(product.specs?.length ? product.specs : [{ label: "", value: "" }]);
        setImages(product.images ?? []);
      } catch {
        setTopMessage("网络异常，商品资料未能加载。");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [productId]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const complianceMissing = useMemo(() => {
    const missing: string[] = [];
    if (form.summary.trim().length < 10) missing.push("商品摘要");
    if (!form.countryOfOrigin.trim()) missing.push("产地");
    if (!form.materials.trim()) missing.push("材质");
    if (!form.handlingTime.trim()) missing.push("发货时效");
    if (images.some((image) => !image.alt.trim())) missing.push("图片 Alt text");
    if (form.ageGrade === "children" && !form.warning.trim()) missing.push("安全警示");
    if (form.compareAtPrice && !form.compareAtBasis.trim()) missing.push("划线价依据");
    if (!form.complianceConfirmed) missing.push("真实性确认");
    return missing;
  }, [form, images]);

  function updateVariant(key: string, patch: Partial<VariantDraft>) {
    setDirty(true);
    setVariants((prev) =>
      prev.map((variant) =>
        variant.clientKey === key ? { ...variant, ...patch } : variant
      )
    );
  }

  function addManualVariant() {
    setDirty(true);
    setVariants((prev) => [
      ...prev,
      {
        clientKey: clientKey(),
        existing: false,
        sku: "",
        label: "",
        options: {},
        price: "",
        onHand: "",
        lowStockAt: "3",
        checkoutUrl: "",
        imageRef: "",
        active: true,
        skuTouched: false,
      },
    ]);
  }

  // 新建且只有一个默认 SKU 时，让 SKU 跟随分类和 URL；用户手改后停止覆盖。
  useEffect(() => {
    if (isEdit || variants.length !== 1) return;
    const only = variants[0];
    if (only.existing || only.skuTouched) return;
    const nextSku = `${form.category}/${form.slug}`;
    if (only.sku !== nextSku) {
      setVariants((prev) =>
        prev.map((variant) =>
          variant.clientKey === only.clientKey
            ? { ...variant, sku: nextSku }
            : variant
        )
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.category, form.slug, isEdit]);

  function generateMatrix() {
    const cleanedAxes = axes
      .map((axis) => ({ name: axis.name.trim(), values: splitValues(axis.values) }))
      .filter((axis) => axis.name && axis.values.length > 0)
      .slice(0, 2);

    if (cleanedAxes.length === 0) {
      setTopMessage("请先填写至少一个规格名和规格值，例如 Size：A5, Pocket。");
      return;
    }

    const combos: Record<string, string>[] = [{}];
    for (const axis of cleanedAxes) {
      const next: Record<string, string>[] = [];
      for (const base of combos) {
        for (const value of axis.values) {
          next.push({ ...base, [axis.name]: value });
        }
      }
      combos.splice(0, combos.length, ...next);
    }

    setVariants((prev) => {
      const used = new Set<string>();
      const unmatchedLegacy = prev.filter(
        (variant) => Object.keys(variant.options).length === 0
      );
      return combos.map((options, index) => {
        const signature = optionsSignature(options);
        const label = Object.values(options).join(" / ");
        const match =
          prev.find(
            (variant) =>
              optionsSignature(variant.options) === signature ||
              variant.label.toLowerCase() === label.toLowerCase()
          ) ??
          // 旧商品的默认 SKU（category/slug）没有规格选项。第一次生成规格矩阵时，
          // 让第一个组合继承该 SKU，避免旧购物车因默认变体被停用而错配到其他规格。
          (index === 0 ? unmatchedLegacy[0] : undefined);
        const valuesSlug = Object.values(options).map(slugify).filter(Boolean).join("-");
        let sku = match?.sku ?? "";
        if (!sku) {
          const base = `${form.category}/${form.slug || "product"}`;
          sku = valuesSlug ? `${base}-${valuesSlug}` : base;
          let suffix = 2;
          const candidate = sku;
          while (used.has(sku)) {
            sku = `${candidate}-${suffix}`;
            suffix += 1;
          }
        }
        used.add(sku.toLowerCase());
        return {
          clientKey: match?.clientKey ?? clientKey(),
          id: match?.id,
          existing: match?.existing ?? false,
          sku,
          label,
          options,
          price: match?.price ?? "",
          onHand: match?.onHand ?? "",
          lowStockAt: match?.lowStockAt ?? "3",
          checkoutUrl: match?.checkoutUrl ?? "",
          imageRef: match?.imageRef ?? "",
          active: match?.active ?? true,
          skuTouched: true,
          stockTouched: match?.stockTouched ?? false,
        };
      });
    });
    setDirty(true);
  }

  function useSingleSku() {
    setAxes([]);
    setVariants((prev) => {
      const keep = prev[0];
      if (keep) {
        return [
          {
            ...keep,
            label: "Standard",
            options: {},
            active: true,
          },
        ];
      }
      return [
        {
          clientKey: clientKey(),
          existing: false,
          sku: `${form.category}/${form.slug}`,
          label: "Standard",
          options: {},
          price: "",
          onHand: "",
          lowStockAt: "3",
          checkoutUrl: "",
          imageRef: "",
          active: true,
        },
      ];
    });
    setDirty(true);
  }

  function updateSpec(index: number, patch: Partial<SpecDraft>) {
    setDirty(true);
    setSpecs((prev) =>
      prev.map((spec, i) => (i === index ? { ...spec, ...patch } : spec))
    );
  }

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadMessage("");
    for (const file of Array.from(files).slice(0, 8)) {
      const data = new FormData();
      data.append("file", file);
      try {
        const response = await fetch("/api/admin/media", {
          method: "POST",
          body: data,
        });
        const result = await response.json();
        if (!response.ok) {
          setUploadMessage(
            result?.message ||
              (response.status === 503
                ? "R2 图片存储尚未配置；可先在下方粘贴图片链接，或按 README 创建 bucket。"
                : "图片上传失败，请检查格式和大小（JPG/PNG/WebP，≤5MB）。")
          );
          break;
        }
        setImages((prev) => [
          ...prev,
          { key: result.key, url: result.url, alt: result.alt ?? "" },
        ]);
        setDirty(true);
      } catch {
        setUploadMessage("网络异常，图片上传未完成。");
        break;
      }
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function moveImage(index: number, direction: -1 | 1) {
    setDirty(true);
    setImages((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function submit(mode: "draft" | "save") {
    setTopMessage("");
    setErrors({});
    setSuccess("");

    const status =
      mode === "draft"
        ? "draft"
        : form.status === "draft"
          ? "active"
          : form.status;

    // 前端先拦截新建 SKU 的空库存，但显式 "0" 合法。
    const localErrors: Record<string, string> = {};
    variants.forEach((variant, index) => {
      if (!variant.existing && variant.onHand.trim() === "") {
        localErrors[`variants.${index}.onHand`] =
          "新 SKU 必须填写初始库存；0 表示售罄。";
      }
      if (
        variant.existing &&
        variant.stockTouched &&
        (variant.onHand.trim() === "" ||
          !Number.isInteger(Number(variant.onHand)) ||
          Number(variant.onHand) < 0)
      ) {
        localErrors[`variants.${index}.onHand`] =
          "修改库存时需填写 0 或更大的整数；若不想调整，请恢复原数字。";
      }
      if (!variant.sku.trim()) {
        localErrors[`variants.${index}.sku`] = "SKU 必填。";
      }
    });
    if (!form.name.trim()) localErrors.name = "请填写商品名称。";
    if (!form.price.trim() || Number(form.price) < 0)
      localErrors.price = "请填写有效价格。";
    if (Object.keys(localErrors).length > 0) {
      setErrors(localErrors);
      setTopMessage("请先修正表单中标红的项目。");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const payload = {
      ...form,
      status,
      price: form.price === "" ? null : Number(form.price),
      compareAtPrice: form.compareAtPrice === "" ? null : Number(form.compareAtPrice),
      weightOz: form.weightOz === "" ? null : Number(form.weightOz),
      detail: form.detailText,
      specs: specs.filter((spec) => spec.label.trim()),
      images,
      variants: variants.map((variant) => {
        // 已有 SKU 未手动改库存时省略 onHand，后端会保留实时库存；新 SKU 必须提交初始数量。
        const includeStock = !variant.existing || variant.stockTouched === true;
        return {
          id: variant.id,
          sku: variant.sku.trim(),
          label: variant.label.trim() || "Standard",
          options: variant.options,
          price: variant.price === "" ? null : Number(variant.price),
          onHand:
            includeStock && variant.onHand.trim() !== ""
              ? Number(variant.onHand)
              : undefined,
          lowStockAt: variant.lowStockAt === "" ? 3 : Number(variant.lowStockAt),
          checkoutUrl: variant.checkoutUrl.trim() || null,
          imageRef: variant.imageRef || null,
          active: variant.active,
        };
      }),
    };

    setSaving(mode);
    try {
      const url = isEdit
        ? `/api/admin/products/${encodeURIComponent(productId!)}`
        : "/api/admin/products";
      const response = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data?.fields && typeof data.fields === "object") {
          setErrors(data.fields);
        }
        if (data?.missing?.length) {
          setTopMessage(`还需补全：${data.missing.join(", ")}`);
        } else {
          setTopMessage(
            data?.message ||
              data?.error ||
              "保存失败，请检查标红字段、SKU 或数据库配置。"
          );
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      setDirty(false);
      setSuccess(isEdit ? "商品已保存。" : "商品已创建。");
      if (!isEdit && data.id) {
        router.push(`/admin/products/${encodeURIComponent(data.id)}/edit?created=1`);
        return;
      }
      if (currentProduct) {
        const refreshed = await fetch(
          `/api/admin/products/${encodeURIComponent(productId!)}`,
          { cache: "no-store" }
        ).then((r) => r.json());
        if (refreshed.product) {
          setCurrentProduct(refreshed.product);
          // 用服务端最新库存重置 SKU 行，并清除 stockTouched，避免再次保存旧快照。
          const rows = variantFromProduct(refreshed.product);
          setVariants(rows);
          setAxes(deriveAxes(rows));
        }
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setTopMessage("网络异常，商品尚未保存。");
    } finally {
      setSaving("");
    }
  }

  if (loading) {
    return <p className="admin-muted">正在加载商品资料…</p>;
  }

  const viewPath = currentProduct
    ? `/shop/${currentProduct.category}/${currentProduct.slug}`
    : null;

  return (
    <div className="product-editor">
      <div className="admin-editor-head">
        <div>
          <Link href="/admin?tab=products" className="admin-back">
            ← 返回商品列表
          </Link>
          <h1 className="admin-title">{isEdit ? "编辑商品" : "新增商品"}</h1>
        </div>
        <div className="admin-head-actions">
          {viewPath && (
            <a className="btn" href={viewPath} target="_blank" rel="noreferrer">
              查看前台
            </a>
          )}
          <button
            type="button"
            className="btn"
            disabled={saving !== ""}
            onClick={() => submit("draft")}
          >
            {saving === "draft" ? "保存中…" : "存草稿"}
          </button>
          <button
            type="button"
            className="btn btn--solid"
            disabled={saving !== ""}
            onClick={() => submit("save")}
          >
            {saving === "save" ? "保存中…" : "保存商品"}
          </button>
        </div>
      </div>

      {(topMessage || success || Object.keys(errors).length > 0) && (
        <div
          className={`admin-feedback ${success ? "is-success" : ""}`}
          role="alert"
          aria-live="polite"
        >
          {success || topMessage || "部分字段未通过校验，请查看下方红色提示。"}
          {Object.keys(errors).length > 0 && (
            <ul>
              {Object.entries(errors)
                .slice(0, 8)
                .map(([key, message]) => (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.querySelector(
                          `[data-error-key="${CSS.escape(key)}"]`
                        ) as HTMLElement | null;
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                        el?.querySelector<HTMLInputElement>("input,textarea,select")?.focus();
                      }}
                    >
                      {message}
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}

      <div className="admin-editor-grid">
        <div className="admin-form-main">
          <section className="admin-card-form" data-section="basic">
            <h2>1 · 基础信息</h2>
            <div className="admin-grid-2">
              <label className="admin-field" data-error-key="name">
                <span>商品名称 *</span>
                <input
                  className="field"
                  value={form.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      name,
                      slug:
                        isEdit || slugTouched ? prev.slug : slugify(name),
                    }));
                    setDirty(true);
                  }}
                />
                <FieldError errors={errors} name="name" />
              </label>

              <label className="admin-field" data-error-key="slug">
                <span>URL slug *</span>
                <input
                  className="field"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", slugify(e.target.value));
                  }}
                />
                <small>
                  网址：/shop/{form.category}/{form.slug || "..."}。修改后旧链接会自动跳转。
                </small>
                <FieldError errors={errors} name="slug" />
              </label>

              <label className="admin-field" data-error-key="category">
                <span>商品分类 *</span>
                <select
                  className="field"
                  value={form.category}
                  onChange={(e) => set("category", e.target.value)}
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <FieldError errors={errors} name="category" />
              </label>

              <label className="admin-field" data-error-key="collection">
                <span>营销系列</span>
                <input
                  className="field"
                  list="collection-options"
                  placeholder="First Collection / Valentine"
                  value={form.collection}
                  onChange={(e) => set("collection", e.target.value)}
                />
                <datalist id="collection-options">
                  {(currentProduct?.collection
                    ? [currentProduct.collection]
                    : ["First Collection", "Valentine", "Spring", "Holiday"]
                  ).map((value) => (
                    <option key={value} value={value} />
                  ))}
                </datalist>
              </label>

              <label className="admin-field" data-error-key="tag">
                <span>列表小标签</span>
                <input
                  className="field"
                  placeholder="Cotton eyelet · A5"
                  value={form.tag}
                  onChange={(e) => set("tag", e.target.value)}
                />
              </label>

              <div className="admin-field" data-error-key="status">
                <span>状态</span>
                <select
                  className="field"
                  value={form.status}
                  onChange={(e) => set("status", e.target.value)}
                >
                  <option value="draft">草稿（不公开）</option>
                  <option value="active">上架中（0 库存显示售罄）</option>
                  <option value="preorder">预售</option>
                  <option value="upcoming">即将上市</option>
                  <option value="archived">归档（不公开）</option>
                </select>
                <FieldError errors={errors} name="status" />
              </div>

              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => set("featured", e.target.checked)}
                />
                显示在首页精选
              </label>
            </div>

            <label className="admin-field" data-error-key="summary">
              <span>一句话摘要 *</span>
              <textarea
                className="field admin-textarea"
                rows={2}
                value={form.summary}
                onChange={(e) => set("summary", e.target.value)}
              />
              <FieldError errors={errors} name="summary" />
            </label>
          </section>

          <section className="admin-card-form" data-section="pricing">
            <h2>2 · 价格与 SKU 库存</h2>
            <div className="admin-grid-3">
              <label className="admin-field" data-error-key="price">
                <span>基础价格 USD *</span>
                <input
                  className="field"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => set("price", e.target.value)}
                />
                <FieldError errors={errors} name="price" />
              </label>
              <label className="admin-field" data-error-key="compareAtPrice">
                <span>划线价（可选）</span>
                <input
                  className="field"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.compareAtPrice}
                  onChange={(e) => set("compareAtPrice", e.target.value)}
                />
                <FieldError errors={errors} name="compareAtPrice" />
              </label>
              <label className="admin-field" data-error-key="compareAtBasis">
                <span>划线价依据</span>
                <input
                  className="field"
                  placeholder="例如：过去 30 天售价 $42 / 厂商建议零售价"
                  value={form.compareAtBasis}
                  onChange={(e) => set("compareAtBasis", e.target.value)}
                />
                <FieldError errors={errors} name="compareAtBasis" />
              </label>
            </div>
            <p className="admin-hint">
              新 SKU 必须填写初始库存，<strong>0 表示前台显示 Sold out</strong>
              ，不是无限库存。编辑已有商品时，未手动改动的库存框不会覆盖实时库存；日常盘点请使用上方
              Inventory 标签。已有 SKU 编码用于订单和库存，创建后不能修改。
            </p>

            <div className="admin-axis-box">
              <div className="admin-axis-head">
                <strong>规格维度（最多 2 个）</strong>
                <div className="admin-inline-actions">
                  <button type="button" className="btn admin-small-btn" onClick={generateMatrix}>
                    生成/更新 SKU 组合
                  </button>
                  <button type="button" className="btn admin-small-btn" onClick={addManualVariant}>
                    手动加一行
                  </button>
                  {axes.length > 0 && (
                    <button type="button" className="btn admin-small-btn" onClick={useSingleSku}>
                      改回单 SKU
                    </button>
                  )}
                </div>
              </div>
              {[0, 1].map((axisIndex) => {
                const axis = axes[axisIndex];
                if (!axis && axisIndex > 0 && axes.length >= 1) {
                  return (
                    <button
                      type="button"
                      key="add-axis"
                      className="btn admin-small-btn"
                      onClick={() => setAxes((prev) => [...prev, { name: "", values: "" }])}
                    >
                      + 第二个规格（如 Color）
                    </button>
                  );
                }
                if (!axis) return null;
                return (
                  <div className="admin-grid-2" key={axisIndex}>
                    <input
                      className="field"
                      placeholder="规格名，如 Size / Color"
                      value={axis.name}
                      onChange={(e) =>
                        setAxes((prev) =>
                          prev.map((item, i) =>
                            i === axisIndex ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                    />
                    <input
                      className="field"
                      placeholder="规格值，用逗号分隔：A5, Pocket"
                      value={axis.values}
                      onChange={(e) =>
                        setAxes((prev) =>
                          prev.map((item, i) =>
                            i === axisIndex ? { ...item, values: e.target.value } : item
                          )
                        )
                      }
                    />
                  </div>
                );
              })}
              {axes.length === 0 && (
                <button
                  type="button"
                  className="btn admin-small-btn"
                  onClick={() => setAxes([{ name: "Size", values: "" }])}
                >
                  + 添加规格选项（颜色/尺寸）
                </button>
              )}
            </div>

            <div className="admin-variant-table-wrap">
              <table className="admin-variant-table">
                <thead>
                  <tr>
                    <th>SKU / 规格</th>
                    <th>价格覆盖</th>
                    <th>在库 *</th>
                    <th>预警</th>
                    <th>购买链接</th>
                    <th>启用</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.map((variant, index) => (
                    <tr
                      key={variant.clientKey}
                      data-error-key={`variants.${index}.onHand`}
                    >
                      <td>
                        <input
                          className="field"
                          value={variant.sku}
                          readOnly={variant.existing}
                          placeholder={`${form.category}/${form.slug}-a5`}
                          onChange={(e) =>
                            updateVariant(variant.clientKey, {
                              sku: e.target.value,
                              skuTouched: true,
                            })
                          }
                        />
                        <input
                          className="field admin-variant-label"
                          value={variant.label}
                          placeholder="A5 / Peony"
                          onChange={(e) =>
                            updateVariant(variant.clientKey, { label: e.target.value })
                          }
                        />
                        {errors[`variants.${index}.sku`] && (
                          <p className="admin-field-error">{errors[`variants.${index}.sku`]}</p>
                        )}
                        {errors[`variants.${index}.onHand`] && (
                          <p className="admin-field-error">
                            {errors[`variants.${index}.onHand`]}
                          </p>
                        )}
                      </td>
                      <td>
                        <input
                          className="field"
                          type="number"
                          min="0"
                          step="0.01"
                          value={variant.price}
                          placeholder={form.price || "基础价"}
                          onChange={(e) =>
                            updateVariant(variant.clientKey, { price: e.target.value })
                          }
                        />
                        {errors[`variants.${index}.price`] && (
                          <p className="admin-field-error">
                            {errors[`variants.${index}.price`]}
                          </p>
                        )}
                      </td>
                      <td>
                        <input
                          className="field admin-stock-input"
                          type="number"
                          min="0"
                          step="1"
                          value={variant.onHand}
                          placeholder="必填，0=售罄"
                          onChange={(e) =>
                            updateVariant(variant.clientKey, {
                              onHand: e.target.value,
                              stockTouched: true,
                            })
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="field admin-stock-input"
                          type="number"
                          min="0"
                          value={variant.lowStockAt}
                          onChange={(e) =>
                            updateVariant(variant.clientKey, { lowStockAt: e.target.value })
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="field"
                          type="url"
                          placeholder="可选 PayPal/支付链接"
                          value={variant.checkoutUrl}
                          onChange={(e) =>
                            updateVariant(variant.clientKey, { checkoutUrl: e.target.value })
                          }
                        />
                        {images.length > 0 && (
                          <select
                            className="field admin-variant-image"
                            value={variant.imageRef}
                            onChange={(e) =>
                              updateVariant(variant.clientKey, { imageRef: e.target.value })
                            }
                          >
                            <option value="">规格图：跟随主图</option>
                            {images.map((image, imageIndex) => {
                              const value = image.key || image.url;
                              return (
                                <option key={value} value={value}>
                                  图 {imageIndex + 1}
                                  {image.alt ? ` · ${image.alt.slice(0, 24)}` : ""}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={variant.active}
                          onChange={(e) =>
                            updateVariant(variant.clientKey, { active: e.target.checked })
                          }
                          aria-label={`启用 ${variant.sku || index + 1}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {errors.variants && <p className="admin-field-error">{errors.variants}</p>}
          </section>

          <section className="admin-card-form" data-section="images">
            <h2>3 · 商品图片</h2>
            <p className="admin-hint">
              支持 JPG / PNG / WebP，单张 ≤ 5MB，最多 8 张。第一张作为主图；每张图请填写英文 Alt text。
            </p>
            <div className="admin-image-actions">
              <button
                type="button"
                className="btn btn--solid"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? "上传中…" : "上传图片"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                onChange={(e) => uploadFiles(e.target.files)}
              />
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setImages((prev) => [...prev, { url: "", alt: "" }]);
                  setDirty(true);
                }}
              >
                或添加图片链接
              </button>
            </div>
            {uploadMessage && <p className="admin-field-error">{uploadMessage}</p>}
            {errors.images && <p className="admin-field-error">{errors.images}</p>}

            <div className="admin-image-grid">
              {images.map((image, index) => (
                <div className="admin-image-card" key={`${image.url}-${index}`}>
                  <div className="admin-image-preview">
                    {image.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image.url} alt={image.alt || "商品预览"} />
                    ) : (
                      <span className="admin-muted">粘贴图片 URL</span>
                    )}
                  </div>
                  <input
                    className="field"
                    placeholder="https://... 或 /api/media/..."
                    value={image.url}
                    onChange={(e) => {
                      setDirty(true);
                      setImages((prev) =>
                        prev.map((item, i) =>
                          i === index ? { ...item, url: e.target.value } : item
                        )
                      );
                    }}
                  />
                  <input
                    className="field"
                    placeholder="Alt text（图片说明，必填）"
                    value={image.alt}
                    onChange={(e) => {
                      setDirty(true);
                      setImages((prev) =>
                        prev.map((item, i) =>
                          i === index ? { ...item, alt: e.target.value } : item
                        )
                      );
                    }}
                  />
                  <div className="admin-image-card-actions">
                    <button
                      type="button"
                      className="btn admin-small-btn"
                      onClick={() => moveImage(index, -1)}
                      disabled={index === 0}
                    >
                      前移
                    </button>
                    <button
                      type="button"
                      className="btn admin-small-btn"
                      onClick={() => moveImage(index, 1)}
                      disabled={index === images.length - 1}
                    >
                      后移
                    </button>
                    <button
                      type="button"
                      className="btn admin-small-btn admin-danger-btn"
                      onClick={() => {
                        setDirty(true);
                        setImages((prev) => prev.filter((_, i) => i !== index));
                      }}
                    >
                      移除
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <label className="admin-field" style={{ marginTop: 16 }}>
              <span>无图片时使用的品牌占位视觉</span>
              <select
                className="field"
                value={form.art}
                onChange={(e) => set("art", e.target.value)}
              >
                {ART_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="admin-card-form" data-section="story">
            <h2>4 · 商品故事与规格表</h2>
            <label className="admin-field">
              <span>详情段落（空行分段）</span>
              <textarea
                className="field admin-textarea"
                rows={7}
                value={form.detailText}
                onChange={(e) => set("detailText", e.target.value)}
                placeholder="第一段材质与工艺；空一行后写第二段使用场景。"
              />
            </label>

            <div className="admin-spec-list">
              {specs.map((spec, index) => (
                <div className="admin-grid-2" key={index}>
                  <input
                    className="field"
                    placeholder="规格名，如 Size"
                    value={spec.label}
                    onChange={(e) => updateSpec(index, { label: e.target.value })}
                  />
                  <div className="admin-spec-value-row">
                    <input
                      className="field"
                      placeholder="规格值，如 A5 148 × 210 mm"
                      value={spec.value}
                      onChange={(e) => updateSpec(index, { value: e.target.value })}
                    />
                    <button
                      type="button"
                      className="btn admin-small-btn admin-danger-btn"
                      onClick={() =>
                        setSpecs((prev) =>
                          prev.length === 1
                            ? [{ label: "", value: "" }]
                            : prev.filter((_, i) => i !== index)
                        )
                      }
                      aria-label="删除规格行"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn admin-small-btn"
              onClick={() => setSpecs((prev) => [...prev, { label: "", value: "" }])}
            >
              + 添加规格行
            </button>
          </section>

          <section className="admin-card-form" data-section="compliance">
            <h2>5 · 物流、材质与美国合规</h2>
            <div className="admin-grid-2">
              <label className="admin-field" data-error-key="countryOfOrigin">
                <span>产地 *</span>
                <input
                  className="field"
                  value={form.countryOfOrigin}
                  onChange={(e) => set("countryOfOrigin", e.target.value)}
                />
                <FieldError errors={errors} name="countryOfOrigin" />
              </label>
              <label className="admin-field" data-error-key="materials">
                <span>材质 / 成分 *</span>
                <input
                  className="field"
                  placeholder="Cotton eyelet, board, satin..."
                  value={form.materials}
                  onChange={(e) => set("materials", e.target.value)}
                />
                <FieldError errors={errors} name="materials" />
              </label>
              <label className="admin-field" data-error-key="handlingTime">
                <span>处理 / 发货时效 *</span>
                <input
                  className="field"
                  placeholder="Ships in 3–5 business days"
                  value={form.handlingTime}
                  onChange={(e) => set("handlingTime", e.target.value)}
                />
                <FieldError errors={errors} name="handlingTime" />
              </label>
              <label className="admin-field" data-error-key="preorderDate">
                <span>预售 / 到货日期（可选）</span>
                <input
                  className="field"
                  type="date"
                  value={form.preorderDate}
                  onChange={(e) => set("preorderDate", e.target.value)}
                />
                <FieldError errors={errors} name="preorderDate" />
              </label>
              <label className="admin-field" data-error-key="weightOz">
                <span>重量 oz（用于运费/税务）</span>
                <input
                  className="field"
                  type="number"
                  min="0"
                  step="0.1"
                  value={form.weightOz}
                  onChange={(e) => set("weightOz", e.target.value)}
                />
                <FieldError errors={errors} name="weightOz" />
              </label>
              <label className="admin-field">
                <span>尺寸 / 包装尺寸</span>
                <input
                  className="field"
                  value={form.dimensions}
                  onChange={(e) => set("dimensions", e.target.value)}
                />
              </label>
              <div className="admin-field" data-error-key="ageGrade">
                <span>适龄范围</span>
                <select
                  className="field"
                  value={form.ageGrade}
                  onChange={(e) => set("ageGrade", e.target.value)}
                >
                  {AGE_GRADE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <FieldError errors={errors} name="ageGrade" />
              </div>
              <label className="admin-field">
                <span>税务分类 / TaxJar code（可选）</span>
                <input
                  className="field"
                  placeholder="留空 = 普通实体商品"
                  value={form.taxCode}
                  onChange={(e) => set("taxCode", e.target.value)}
                />
              </label>
            </div>

            <label className="admin-field" data-error-key="warning">
              <span>安全警示（小零件、磁铁、尖锐部件等）</span>
              <textarea
                className="field admin-textarea"
                rows={3}
                placeholder="Choking hazard — small parts. Not intended for children under 3..."
                value={form.warning}
                onChange={(e) => set("warning", e.target.value)}
              />
              <FieldError errors={errors} name="warning" />
            </label>

            <label className="admin-check">
              <input
                type="checkbox"
                checked={form.finalSale}
                onChange={(e) => set("finalSale", e.target.checked)}
              />
              该商品属于最终销售 / 拆封后不可退货（如已拆盲盒、定制品）
            </label>

            <label
              className="admin-check admin-confirm"
              data-error-key="complianceConfirmed"
            >
              <input
                type="checkbox"
                checked={form.complianceConfirmed}
                onChange={(e) => set("complianceConfirmed", e.target.checked)}
              />
              <span>
                我确认商品描述、图片使用权、产地、材质、安全警示、库存和发货时效均真实准确；如含划线价，该价格有真实销售或厂商标价依据。*
              </span>
            </label>
            <FieldError errors={errors} name="complianceConfirmed" />
          </section>

          <section className="admin-card-form" data-section="seo">
            <h2>6 · SEO 与外部结账（可选）</h2>
            <label className="admin-field">
              <span>SEO 标题</span>
              <input
                className="field"
                value={form.seoTitle}
                onChange={(e) => set("seoTitle", e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>SEO 描述</span>
              <textarea
                className="field admin-textarea"
                rows={2}
                value={form.seoDescription}
                onChange={(e) => set("seoDescription", e.target.value)}
              />
            </label>
            <label className="admin-field" data-error-key="checkoutUrl">
              <span>商品级外部购买链接（PayPal / Airwallex / Stripe）</span>
              <input
                className="field"
                type="url"
                placeholder="https://..."
                value={form.checkoutUrl}
                onChange={(e) => set("checkoutUrl", e.target.value)}
              />
              <small>若 SKU 行单独填写链接，优先使用 SKU 链接；都留空则使用站内购物车与 PayPal 结账。</small>
              <FieldError errors={errors} name="checkoutUrl" />
            </label>
          </section>
        </div>

        <aside className="admin-sidebar">
          <div className="admin-side-card">
            <h3>上架检查</h3>
            <p className="admin-muted">
              当前状态：<strong>{form.status}</strong>
            </p>
            <ul className="admin-checklist">
              <li className={form.name ? "is-ok" : "is-missing"}>商品名称与 URL</li>
              <li className={form.price !== "" ? "is-ok" : "is-missing"}>基础价格</li>
              <li
                className={
                  variants.every((v) => v.existing || v.onHand !== "")
                    ? "is-ok"
                    : "is-missing"
                }
              >
                新 SKU 初始库存
              </li>
              <li className={images.length ? "is-ok" : "is-warn"}>
                商品图片（可先用占位视觉）
              </li>
              <li className={complianceMissing.length === 0 ? "is-ok" : "is-missing"}>
                美国合规资料与确认
              </li>
            </ul>
            {complianceMissing.length > 0 && (
              <p className="admin-hint">待补：{complianceMissing.join("、")}。</p>
            )}
            <div className="admin-side-actions">
              <button
                type="button"
                className="btn"
                disabled={saving !== ""}
                onClick={() => submit("draft")}
              >
                存草稿
              </button>
              <button
                type="button"
                className="btn btn--solid"
                disabled={saving !== ""}
                onClick={() => submit("save")}
              >
                {saving === "save" ? "保存中…" : "保存并应用状态"}
              </button>
            </div>
            {viewPath && (
              <a className="admin-side-link" href={viewPath} target="_blank" rel="noreferrer">
                在新窗口查看商品页 ↗
              </a>
            )}
          </div>
          <div className="admin-side-card admin-side-note">
            <h3>库存如何工作</h3>
            <p>可售 = 在库 − 15 分钟内未付款订单占用。付款成功后才真正扣减；超时未支付的占用会自动释放。</p>
            <Link href="/admin?tab=inventory">前往库存盘点 →</Link>
          </div>
        </aside>
      </div>

      <div className="admin-mobile-savebar">
        <button
          type="button"
          className="btn"
          disabled={saving !== ""}
          onClick={() => submit("draft")}
        >
          草稿
        </button>
        <button
          type="button"
          className="btn btn--solid"
          disabled={saving !== ""}
          onClick={() => submit("save")}
        >
          保存商品
        </button>
      </div>
    </div>
  );
}
