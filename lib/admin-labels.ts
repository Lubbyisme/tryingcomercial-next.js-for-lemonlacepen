import {
  priceBounds,
  type CatalogProduct,
  type ProductStatus,
} from "@/lib/product-types";

export const ADMIN_STATUS_LABEL: Record<ProductStatus, string> = {
  draft: "草稿",
  active: "上架中",
  preorder: "预售",
  upcoming: "即将上市",
  archived: "已归档",
};

export const CATEGORY_OPTIONS = [
  { value: "journals", label: "Journals · 手账本" },
  { value: "inserts", label: "Inserts & Refills · 内页" },
  { value: "decor", label: "Decor & Stickers · 装饰" },
  { value: "accessories", label: "Accessories · 配件" },
  { value: "mystery-box", label: "Mystery Box · 盲盒" },
] as const;

/** 列表中使用的短中文分类名；未知分类回退到原始 slug。 */
export const CATEGORY_SHORT_LABEL: Record<string, string> = {
  journals: "期刊",
  inserts: "插入页",
  decor: "装饰",
  accessories: "配件",
  "mystery-box": "盲盒",
};

export function categoryLabel(slug: string): string {
  return CATEGORY_SHORT_LABEL[slug] ?? slug;
}

function normalizeAmount(value: number | string | null | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    // 兼容历史文本价格（例如误填的 “36.00美元”），只取数字部分。
    const parsed = Number(value.replace(/[^0-9.\-]/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** 后台金额统一显示 US$0.00；调用处应加 translate="no"，避免浏览器翻译改成“美元”。 */
export function formatAdminMoney(
  amount: number | string | null | undefined,
  currency = "USD"
): string {
  const numeric = normalizeAmount(amount);
  const value = numeric === null ? "—" : numeric.toFixed(2);
  if (currency === "USD") return `US$${value}`;
  if (currency === "EUR") return `€${value}`;
  return `${currency} ${value}`;
}

export function adminPriceLabel(product: CatalogProduct): string {
  const { min, max, hasRange } = priceBounds(product);
  if (!hasRange) return formatAdminMoney(min, "USD");
  return `${formatAdminMoney(min, "USD")} – ${formatAdminMoney(max, "USD")}`;
}

export const AGE_GRADE_OPTIONS = [
  { value: "general", label: "一般用途 / 13 岁以上" },
  { value: "14plus", label: "14+（非儿童产品）" },
  { value: "children", label: "12 岁以下儿童产品（需额外警示与合规资料）" },
] as const;

export const ART_OPTIONS = [
  { value: "art--pleat", label: "褶皱缎面（粉）" },
  { value: "art--eyelet", label: "打孔蕾丝（奶白）" },
  { value: "art--ribbon", label: "缎带柠檬（柔粉）" },
  { value: "art--paper", label: "米色内页纸" },
  { value: "art--grid", label: "网格内页纸" },
  { value: "art--stickers", label: "贴纸散布" },
  { value: "art--pouch", label: "绗缝布面（笔袋）" },
  { value: "art--box", label: "深紫礼盒（盲盒）" },
  { value: "art--lemon", label: "柠檬马卡龙" },
  { value: "art--dusk", label: "暮色渐变" },
] as const;
