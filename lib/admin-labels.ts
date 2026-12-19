import type { ProductStatus } from "@/lib/product-types";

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
