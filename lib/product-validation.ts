import { CATEGORIES } from "@/lib/catalog";
import type { AgeGrade, ProductStatus } from "@/lib/product-types";

/**
 * 商品后台输入校验与规范化（前后端可共用类型；实际写库仍由服务端二次校验）。
 * 注意：库存空字符串和数字 0 必须区分 —— 0 是合法的“售罄”，缺失则不能静默默认成 0。
 */

export const PRODUCT_STATUSES: ProductStatus[] = [
  "draft",
  "active",
  "preorder",
  "upcoming",
  "archived",
];

export const AGE_GRADES: AgeGrade[] = ["general", "14plus", "children"];

export const MAX_IMAGES = 8;
export const MAX_VARIANTS = 100;

export type VariantInput = {
  id?: string;
  sku?: string;
  label?: string;
  options?: Record<string, string>;
  price?: number | string | null;
  compareAtPrice?: number | string | null;
  checkoutUrl?: string | null;
  imageRef?: string | null;
  active?: boolean;
  onHand?: number | string | null;
  lowStockAt?: number | string | null;
};

export type ProductInput = {
  name?: string;
  slug?: string;
  category?: string;
  collection?: string;
  tag?: string;
  summary?: string;
  detail?: unknown;
  specs?: unknown;
  price?: number | string | null;
  compareAtPrice?: number | string | null;
  compareAtBasis?: string | null;
  art?: string;
  images?: unknown;
  status?: string;
  featured?: boolean;
  checkoutUrl?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  countryOfOrigin?: string;
  materials?: string | null;
  weightOz?: number | string | null;
  dimensions?: string | null;
  handlingTime?: string | null;
  preorderDate?: string | null;
  ageGrade?: string;
  warning?: string | null;
  finalSale?: boolean;
  taxCode?: string | null;
  complianceConfirmed?: boolean;
  variants?: VariantInput[];
};

export type NormalizedImage = { key?: string; url: string; alt: string };
export type NormalizedSpec = { label: string; value: string };
export type NormalizedVariant = {
  id?: string;
  sku: string;
  label: string;
  options: Record<string, string>;
  price: number | null;
  compareAtPrice: number | null;
  checkoutUrl: string | null;
  imageRef: string | null;
  active: boolean;
  position: number;
  onHand?: number;
  lowStockAt: number;
};

export type NormalizedProduct = {
  name: string;
  slug: string;
  category: string;
  collection: string;
  tag: string;
  summary: string;
  detail: string[];
  specs: NormalizedSpec[];
  price: number;
  compareAtPrice: number | null;
  compareAtBasis: string;
  art: string;
  images: NormalizedImage[];
  status: ProductStatus;
  featured: boolean;
  checkoutUrl: string | null;
  seoTitle: string;
  seoDescription: string;
  countryOfOrigin: string;
  materials: string;
  weightOz: number | null;
  dimensions: string;
  handlingTime: string;
  preorderDate: string;
  ageGrade: AgeGrade;
  warning: string;
  finalSale: boolean;
  taxCode: string;
  complianceConfirmed: boolean;
  variants: NormalizedVariant[];
};

export type ValidationResult = {
  value?: NormalizedProduct;
  /** key 为表单字段；变体字段使用 variants.0.sku / variants.0.onHand 等 */
  errors: Record<string, string>;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_RE = /^[A-Za-z0-9][A-Za-z0-9/_.-]{0,119}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

function cleanMultiline(value: unknown, maxPerLine = 1200, maxLines = 30): string[] {
  const list = Array.isArray(value)
    ? value
    : String(value ?? "")
        .split(/\n{2,}|\r?\n/)
        .map((line) => line.trim());
  return list
    .map((line) => String(line ?? "").trim().slice(0, maxPerLine))
    .filter(Boolean)
    .slice(0, maxLines);
}

function parseMoney(value: unknown): number | null | undefined {
  if (value === "" || value === null || value === undefined) return null;
  const number = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(number)) return undefined;
  return Math.round(number * 100) / 100;
}

function parseInteger(value: unknown): number | null | undefined {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) return undefined;
  return number;
}

function parseOptionalUrl(value: unknown): string | null | undefined {
  const text = cleanText(value, 500);
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function normalizeImages(value: unknown): NormalizedImage[] {
  if (!Array.isArray(value)) return [];
  const images: NormalizedImage[] = [];
  for (const item of value) {
    if (typeof item === "string") {
      const url = item.trim();
      if (url) images.push({ url, alt: "" });
      continue;
    }
    if (!item || typeof item !== "object") continue;
    const row = item as { key?: unknown; url?: unknown; alt?: unknown };
    const url = cleanText(row.url, 500);
    if (!url) continue;
    const key = cleanText(row.key, 300);
    images.push({
      ...(key ? { key } : {}),
      url,
      alt: cleanText(row.alt, 160),
    });
    if (images.length >= MAX_IMAGES) break;
  }
  return images;
}

function normalizeSpecs(value: unknown): NormalizedSpec[] {
  const raw = Array.isArray(value) ? value : [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as { label?: unknown; value?: unknown };
      const label = cleanText(row.label, 100);
      const val = cleanText(row.value, 300);
      return label ? { label, value: val } : null;
    })
    .filter((item): item is NormalizedSpec => Boolean(item))
    .slice(0, 40);
}

function normalizeOptions(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value as Record<string, unknown>)
    .map(([key, val]) => [cleanText(key, 40), cleanText(val, 80)] as const)
    .filter(([key, val]) => key && val)
    .slice(0, 2);
  return Object.fromEntries(entries);
}

/**
 * @param mode create：所有启用变体必须显式提供 onHand；update：仅校验传入的 onHand，缺省表示不改库存。
 */
export function validateProductInput(
  input: ProductInput,
  mode: "create" | "update"
): ValidationResult {
  const errors: Record<string, string> = {};

  const name = cleanText(input.name, 120);
  if (name.length < 2) errors.name = "请填写商品名称（至少 2 个字符）。";

  let slug = cleanText(input.slug, 80);
  if (!slug) slug = slugify(name);
  if (!slug) {
    errors.slug = "请填写 URL slug。";
  } else if (!SLUG_RE.test(slug)) {
    errors.slug = "只能使用小写英文、数字和连字符，例如 peony-cover。";
  }

  const category = cleanText(input.category, 40);
  if (!CATEGORIES.some((item) => item.slug === category)) {
    errors.category = "请选择现有五个商品分类之一。";
  }

  const status = cleanText(input.status, 20) as ProductStatus;
  if (!PRODUCT_STATUSES.includes(status)) errors.status = "状态值无效。";

  const price = parseMoney(input.price);
  if (price === undefined || price === null || price < 0 || price > 100000) {
    errors.price = "请填写 0–100,000 之间的有效美元价格。";
  }

  const compareAtPrice = parseMoney(input.compareAtPrice);
  if (compareAtPrice === undefined) {
    errors.compareAtPrice = "划线价格式不正确。";
  } else if (
    compareAtPrice !== null &&
    ((price !== undefined && price !== null && compareAtPrice <= price) ||
      compareAtPrice > 100000)
  ) {
    errors.compareAtPrice = "划线价应高于实际售价；如没有真实依据请留空。";
  }

  const compareAtBasis = cleanText(input.compareAtBasis, 300);
  if (compareAtPrice !== null && !compareAtBasis) {
    errors.compareAtBasis = "填写划线价时，必须说明真实售价或厂商标价依据。";
  }

  const collection = cleanText(input.collection, 80);
  const tag = cleanText(input.tag, 100);
  const summary = cleanText(input.summary, 600);
  if ((status === "active" || status === "preorder") && summary.length < 10) {
    errors.summary = "上架前请填写至少一句完整商品摘要（10 个字符以上）。";
  }

  const detail = cleanMultiline(input.detail);
  const specs = normalizeSpecs(input.specs);
  const images = normalizeImages(input.images);

  const art = cleanText(input.art, 60) || "art--paper";
  const productUrl = parseOptionalUrl(input.checkoutUrl);
  if (productUrl === undefined) errors.checkoutUrl = "商品购买链接必须是 http(s) 网址。";

  const seoTitle = cleanText(input.seoTitle, 160);
  const seoDescription = cleanText(input.seoDescription, 320);

  const countryOfOrigin = cleanText(input.countryOfOrigin, 80);
  const materials = cleanText(input.materials, 500);
  const handlingTime = cleanText(input.handlingTime, 200);
  const preorderDate = cleanText(input.preorderDate, 20);
  const dimensions = cleanText(input.dimensions, 200);
  const warning = cleanText(input.warning, 500);
  const taxCode = cleanText(input.taxCode, 50);

  if ((status === "active" || status === "preorder") && !countryOfOrigin) {
    errors.countryOfOrigin = "上架前请填写产地，例如 China。";
  }
  if ((status === "active" || status === "preorder") && !materials) {
    errors.materials = "上架前请填写材质或成分；如暂不确定，请先保存草稿。";
  }
  if ((status === "active" || status === "preorder") && !handlingTime) {
    errors.handlingTime = "上架前请填写处理/发货时效，例如 Ships in 3–5 business days。";
  }
  if (preorderDate && !DATE_RE.test(preorderDate)) {
    errors.preorderDate = "日期格式应为 YYYY-MM-DD，或留空。";
  }

  const ageGrade = cleanText(input.ageGrade, 20) as AgeGrade;
  if (!AGE_GRADES.includes(ageGrade)) errors.ageGrade = "请选择适龄范围。";
  if ((status === "active" || status === "preorder") && ageGrade === "children" && !warning) {
    errors.warning = "儿童商品必须填写小零件、窒息风险或其他适用警示。";
  }

  const weightOz = parseMoney(input.weightOz);
  if (weightOz === undefined || (weightOz !== null && weightOz < 0)) {
    errors.weightOz = "重量需为非负数字（盎司）。";
  }

  const complianceConfirmed = input.complianceConfirmed === true;
  if (
    (status === "active" || status === "preorder") &&
    !complianceConfirmed
  ) {
    errors.complianceConfirmed = "正式售卖前必须勾选资料、图片权利、产地、警示与时效真实性确认。";
  }

  if ((status === "active" || status === "preorder") && images.some((image) => !image.alt.trim())) {
    errors.images = "每张商品图都需要填写英文 Alt text（图片替代文字）。";
  }

  const rawVariants = Array.isArray(input.variants) ? input.variants : [];
  if (rawVariants.length === 0) {
    errors.variants = "至少需要一个 SKU。";
  }
  if (rawVariants.length > MAX_VARIANTS) {
    errors.variants = `单个商品最多 ${MAX_VARIANTS} 个 SKU。`;
  }

  const variants: NormalizedVariant[] = [];
  const skuSeen = new Set<string>();
  let activeCount = 0;

  rawVariants.forEach((raw, index) => {
    const prefix = `variants.${index}`;
    const sku = cleanText(raw?.sku, 120);
    const label = cleanText(raw?.label, 120) || "Standard";
    const options = normalizeOptions(raw?.options);
    const active = raw?.active !== false;
    const variantPrice = parseMoney(raw?.price);
    const variantCompare = parseMoney(raw?.compareAtPrice);
    const variantUrl = parseOptionalUrl(raw?.checkoutUrl);
    const imageRef = cleanText(raw?.imageRef, 500) || null;
    const stockParsed = parseInteger(raw?.onHand);
    const lowParsed = parseInteger(raw?.lowStockAt);

    if (!sku) {
      errors[`${prefix}.sku`] = "SKU 必填。";
    } else if (!SKU_RE.test(sku)) {
      errors[`${prefix}.sku`] = "SKU 只能包含字母、数字、/、_、-、.。";
    } else if (skuSeen.has(sku.toLowerCase())) {
      errors[`${prefix}.sku`] = "同一商品内 SKU 不能重复。";
    } else {
      skuSeen.add(sku.toLowerCase());
    }

    if (variantPrice === undefined || (variantPrice !== null && variantPrice < 0)) {
      errors[`${prefix}.price`] = "价格覆盖需为非负数字，或留空使用基础价。";
    }
    if (variantCompare === undefined) {
      errors[`${prefix}.compareAtPrice`] = "规格划线价格式不正确。";
    }
    if (variantUrl === undefined) {
      errors[`${prefix}.checkoutUrl`] = "SKU 购买链接必须是 http(s) 网址。";
    }

    const hasStockKey =
      raw &&
      Object.prototype.hasOwnProperty.call(raw, "onHand") &&
      raw.onHand !== "" &&
      raw.onHand !== null &&
      raw.onHand !== undefined;

    if (mode === "create" && active && !hasStockKey) {
      errors[`${prefix}.onHand`] = "上架前必须填写库存数量；0 表示售罄。";
    }
    if (hasStockKey) {
      if (stockParsed === undefined || stockParsed === null || stockParsed < 0 || stockParsed > 1_000_000) {
        errors[`${prefix}.onHand`] = "库存需为 0–1,000,000 的整数。";
      }
    }

    if (raw?.lowStockAt !== "" && raw?.lowStockAt !== null && raw?.lowStockAt !== undefined) {
      if (lowParsed === undefined || lowParsed === null || lowParsed < 0 || lowParsed > 10000) {
        errors[`${prefix}.lowStockAt`] = "预警阈值需为 0–10,000 的整数。";
      }
    }

    if (active) activeCount += 1;

    variants.push({
      id: cleanText(raw?.id, 120) || undefined,
      sku,
      label,
      options,
      price: variantPrice ?? null,
      compareAtPrice: variantCompare ?? null,
      checkoutUrl: variantUrl ?? null,
      imageRef,
      active,
      position: index,
      ...(hasStockKey && stockParsed !== undefined && stockParsed !== null
        ? { onHand: stockParsed }
        : {}),
      lowStockAt: lowParsed ?? 3,
    });
  });

  if (rawVariants.length > 0 && activeCount === 0) {
    errors.variants = "至少保留一个启用的 SKU。";
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    errors: {},
    value: {
      name,
      slug,
      category,
      collection,
      tag,
      summary,
      detail,
      specs,
      price: price as number,
      compareAtPrice: compareAtPrice ?? null,
      compareAtBasis,
      art,
      images,
      status: status as ProductStatus,
      featured: input.featured === true,
      checkoutUrl: productUrl ?? null,
      seoTitle,
      seoDescription,
      countryOfOrigin,
      materials,
      weightOz: weightOz ?? null,
      dimensions,
      handlingTime,
      preorderDate,
      ageGrade: ageGrade as AgeGrade,
      warning,
      finalSale: input.finalSale === true,
      taxCode,
      complianceConfirmed,
      variants,
    },
  };
}

/** 快速状态切换等局部 PATCH 只校验允许字段，避免误把库存覆盖为 0。 */
export function validateStatus(status: unknown): ProductStatus | null {
  const value = cleanText(status, 20) as ProductStatus;
  return PRODUCT_STATUSES.includes(value) ? value : null;
}
