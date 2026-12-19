import type { Product as StaticProduct } from "@/lib/catalog";

export type ProductStatus =
  | "draft"
  | "active"
  | "preorder"
  | "upcoming"
  | "archived";

export type AgeGrade = "general" | "children" | "14plus";

export type ProductImage = {
  /** R2 object key；外链图片时可为空 */
  key?: string;
  url: string;
  alt: string;
};

export type VariantOption = Record<string, string>;

export type VariantStock = {
  onHand: number;
  held: number;
  available: number;
  lowStockAt: number;
};

export type ProductVariant = {
  id: string;
  sku: string;
  /** 例如 A5 / Peony；单规格商品可为 Standard */
  label: string;
  options: VariantOption;
  /** 为空时使用商品基础价 */
  price: number | null;
  compareAtPrice?: number | null;
  checkoutUrl?: string | null;
  /** 商品图片 URL 或 R2 key */
  imageRef?: string | null;
  position: number;
  active: boolean;
  stock?: VariantStock | null;
};

export type CatalogProduct = Omit<StaticProduct, "status" | "checkoutUrl"> & {
  /** 数据库内部稳定 ID；静态回退数据使用 static:<category>/<slug> */
  id: string;
  status: ProductStatus;
  collection?: string;
  compareAtPrice?: number | null;
  compareAtBasis?: string | null;
  images: ProductImage[];
  variants: ProductVariant[];
  checkoutUrl?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  countryOfOrigin: string;
  materials?: string | null;
  weightOz?: number | null;
  dimensions?: string | null;
  handlingTime?: string | null;
  preorderDate?: string | null;
  ageGrade: AgeGrade;
  warning?: string | null;
  finalSale: boolean;
  taxCode?: string | null;
  pathHistory: string[];
  complianceConfirmedAt?: string | null;
  sortOrder: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  /** 全部启用 SKU 的库存合计；库存表不存在时为 undefined */
  stockTotal?: number;
  availableTotal?: number;
};

export type PublicCatalogOptions = {
  category?: string;
  includeHidden?: boolean;
  includeInactiveVariants?: boolean;
};

function coercePrice(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/[^0-9.\-]/g, ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function variantPrice(product: CatalogProduct, variant?: ProductVariant | null) {
  const override = variant?.price;
  if (override !== null && override !== undefined) {
    const parsed = coercePrice(override, Number.NaN);
    if (Number.isFinite(parsed)) return parsed;
  }
  return coercePrice(product.price);
}

export function defaultVariant(product: CatalogProduct) {
  return (
    product.variants.find((variant) => variant.active) ??
    product.variants[0] ??
    null
  );
}

export function priceBounds(product: CatalogProduct) {
  const variants = product.variants.filter((variant) => variant.active);
  const prices = (variants.length ? variants : product.variants).map((variant) =>
    variantPrice(product, variant)
  );
  if (prices.length === 0) {
    const fallback = coercePrice(product.price);
    return { min: fallback, max: fallback, hasRange: false };
  }
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return { min, max, hasRange: Math.abs(max - min) > 0.001 };
}

export function formatPriceValue(value: number | string | null | undefined) {
  return `$${coercePrice(value).toFixed(2)}`;
}

export function priceLabel(product: CatalogProduct) {
  const { min, max, hasRange } = priceBounds(product);
  if (!hasRange) return formatPriceValue(min);
  return `${formatPriceValue(min)} – ${formatPriceValue(max)}`;
}

export function primaryImage(product: CatalogProduct, variant?: ProductVariant | null) {
  const ref = variant?.imageRef;
  if (ref) {
    const byKey = product.images.find((image) => image.key === ref);
    if (byKey?.url) return byKey.url;
    const byUrl = product.images.find((image) => image.url === ref);
    if (byUrl?.url) return byUrl.url;
  }
  return product.images[0]?.url || null;
}

export function productPath(product: Pick<CatalogProduct, "category" | "slug">) {
  return `/shop/${product.category}/${product.slug}`;
}

export function isPubliclyVisible(status: ProductStatus) {
  return status === "active" || status === "preorder" || status === "upcoming";
}

/** 库存为 0 的普通在售商品应显示售罄；预售/即将上市按各自状态处理 */
export function isSoldOut(product: CatalogProduct) {
  if (product.status !== "active") return false;
  const variants = product.variants.filter((variant) => variant.active);
  if (variants.length === 0) return true;
  // 库存数据缺失（例如本地静态回退）时不直接判定售罄，由结账接口兜底。
  if (variants.every((variant) => !variant.stock)) return false;
  return variants.every((variant) => (variant.stock?.available ?? 0) <= 0);
}
