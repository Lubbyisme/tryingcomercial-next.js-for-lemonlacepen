/**
 * 结账报价相关的纯函数：金额（整数美分）换算、运费门槛、旧购物车 SKU 解析、
 * 数量与地址校验、金额勾稽。
 *
 * 该文件不依赖 Next.js / D1 / 路径别名，方便用 Node 直接跑自测脚本：
 * `node scripts/checkout-totals.selftest.mjs`
 */

export const QUOTE_MIN_QTY = 1;
export const QUOTE_MAX_QTY = 20;

/** 单次报价最多接受的购物车行数（合并同 SKU 之前） */
export const MAX_QUOTE_ITEM_ROWS = 50;

/* ------------------------------------------------------------------ */
/* 金额                                                                */
/* ------------------------------------------------------------------ */

/** 美元 number（可能有浮点误差）→ 整数美分 */
export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100);
}

/** 整数美分 → 美元 number（保留到分） */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/** 四舍五入到两位小数（返回 number；JSON 不保留末尾 0，展示层用 toFixed(2)） */
export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}

export function formatCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** 运费：小计达到免运门槛为 0，否则固定运费。入参/返回均为整数美分。 */
export function shippingCentsFor(
  subtotalCents: number,
  freeShippingThreshold: number,
  flatShipping: number
): number {
  return subtotalCents >= toCents(freeShippingThreshold)
    ? 0
    : toCents(flatShipping);
}

/**
 * 统一总价计算。所有金额先换成整数美分，因此
 * subtotal + shipping + tax == total 在响应中严格成立，
 * 不存在分行四舍五入造成的差值。
 */
export function totalCentsFor(
  subtotalCents: number,
  shippingCents: number,
  taxCents: number
): number {
  return subtotalCents + shippingCents + taxCents;
}

/* ------------------------------------------------------------------ */
/* 输入清洗与数量                                                      */
/* ------------------------------------------------------------------ */

export function cleanRef(value: unknown, maxLength = 160): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

/** 仅接受 1–20 的整数（字符串数字也接受）；非法值返回 null，由路由决定 400。 */
export function normalizeQuantity(raw: unknown): number | null {
  let value = raw;
  if (typeof value === "string" && value.trim() !== "") {
    value = Number(value);
  }
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < QUOTE_MIN_QTY || value > QUOTE_MAX_QTY) return null;
  return value;
}

/* ------------------------------------------------------------------ */
/* SKU / 旧购物车兼容解析                                              */
/* ------------------------------------------------------------------ */

export type QuoteVariantLike = {
  sku: string;
  label?: string | null;
  price?: number | null;
  active?: boolean;
};

export type QuoteProductLike<V extends QuoteVariantLike = QuoteVariantLike> = {
  category: string;
  slug: string;
  name?: string;
  price: number;
  pathHistory?: string[] | null;
  variants: V[];
};

export type ItemRef = {
  sku?: string;
  category?: string;
  slug?: string;
};

export type ResolvedItem<P extends QuoteProductLike = QuoteProductLike> = {
  product: P;
  variant: P["variants"][number];
  /** sku：直接命中 variant.sku；legacy_path：用 category/slug（含旧路径）匹配默认 variant */
  matchedBy: "sku" | "legacy_path";
};

export function legacySku(category: string, slug: string): string {
  return `${category}/${slug}`;
}

function variantBySku<P extends QuoteProductLike>(
  product: P,
  sku: string
): P["variants"][number] | null {
  if (!sku) return null;
  const exact = product.variants.filter((variant) => variant.sku === sku);
  const lowered = sku.toLowerCase();
  const matches = exact.length
    ? exact
    : product.variants.filter(
        (variant) => variant.sku.toLowerCase() === lowered
      );
  if (matches.length === 0) return null;
  return matches.find((variant) => variant.active !== false) ?? matches[0];
}

export function defaultVariantOf<P extends QuoteProductLike>(
  product: P
): P["variants"][number] | null {
  return (
    product.variants.find((variant) => variant.active !== false) ??
    product.variants[0] ??
    null
  );
}

/**
 * 解析一行购物车引用：
 * 1. 优先用 variant.sku 精确匹配（忽略大小写兜底）；
 * 2. 旧购物车没有 sku 时，用 `${category}/${slug}` 匹配当前路径或 pathHistory，
 *    再取该商品的默认 variant（其 SKU 即历史 category/slug）；
 * 3. 只传了形如 `category/slug` 的 sku 时，拆分后走第 2 步。
 */
export function resolveItem<P extends QuoteProductLike>(
  products: readonly P[],
  ref: ItemRef
): ResolvedItem<P> | null {
  const sku = cleanRef(ref.sku);
  let category = cleanRef(ref.category).toLowerCase();
  let slug = cleanRef(ref.slug).toLowerCase();

  if ((!category || !slug) && sku.includes("/")) {
    const slashIndex = sku.indexOf("/");
    const derivedCategory = sku.slice(0, slashIndex).toLowerCase();
    const derivedSlug = sku.slice(slashIndex + 1).toLowerCase();
    if (derivedCategory && derivedSlug) {
      category = category || derivedCategory;
      slug = slug || derivedSlug;
    }
  }

  // 1) 直接按变体 SKU 查找。
  if (sku) {
    for (const product of products) {
      const variant = variantBySku(product, sku);
      if (variant) return { product, variant, matchedBy: "sku" };
    }
  }

  // 2) 旧购物车 category/slug（或旧路径）→ 默认 variant。
  if (category && slug) {
    const legacyKey = legacySku(category, slug);
    const product =
      products.find(
        (entry) =>
          entry.category.toLowerCase() === category &&
          entry.slug.toLowerCase() === slug
      ) ??
      products.find((entry) =>
        (entry.pathHistory ?? []).some(
          (path) => path.toLowerCase() === legacyKey
        )
      );

    if (product) {
      const variant = defaultVariantOf(product);
      if (variant) return { product, variant, matchedBy: "legacy_path" };
    }
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* 国家 / 州 / 邮编                                                    */
/* ------------------------------------------------------------------ */

const COUNTRY_NAMES: Record<string, string> = {
  "united states": "US",
  "united states of america": "US",
  usa: "US",
  us: "US",
  canada: "CA",
  "united kingdom": "GB",
  uk: "GB",
  "great britain": "GB",
  australia: "AU",
  "new zealand": "NZ",
  ireland: "IE",
  poland: "PL",
  germany: "DE",
  france: "FR",
  netherlands: "NL",
  belgium: "BE",
  austria: "AT",
  italy: "IT",
  spain: "ES",
  sweden: "SE",
  denmark: "DK",
  czechia: "CZ",
  "czech republic": "CZ",
  slovakia: "SK",
  portugal: "PT",
  finland: "FI",
};

const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
  "DC",
]);

const US_STATE_NAMES: Record<string, string> = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  "district of columbia": "DC",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
};

/** 把国家输入规范化为 ISO 3166-1 alpha-2（无法识别时返回大写原值的前两位）。 */
export function normalizeCountry(raw: unknown): string {
  const value = cleanRef(raw, 80);
  if (!value) return "";
  const upper = value.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper)) return upper;
  const byName = COUNTRY_NAMES[value.toLowerCase()];
  if (byName) return byName;
  return upper.slice(0, 2);
}

/** 接受两位州代码或完整州名；无法识别返回空字符串（区别于“未填写”）。 */
export function normalizeUsState(raw: unknown): string {
  const value = cleanRef(raw, 40);
  if (!value) return "";
  const upper = value.toUpperCase().replace(/\s+/g, " ").trim();
  if (/^[A-Z]{2}$/.test(upper)) {
    return US_STATE_CODES.has(upper) ? upper : "";
  }
  return US_STATE_NAMES[value.toLowerCase().replace(/\s+/g, " ").trim()] ?? "";
}

/** US ZIP：5 位或 ZIP+4；返回大写规范化值，不合法返回 null。 */
export function normalizeUsPostal(raw: unknown): string | null {
  const value = cleanRef(raw, 20).toUpperCase();
  if (/^\d{5}(-?\d{4})?$/.test(value)) {
    return value.length > 5 ? value.replace(/^(\d{5})(\d{4})$/, "$1-$2") : value;
  }
  return null;
}

export type NormalizedAddress = {
  country: string;
  stateInput: string;
  state: string;
  postalInput: string;
  postal: string;
  city: string;
  street: string;
  isUs: boolean;
};

export function normalizeAddress(customer: {
  country?: unknown;
  state?: unknown;
  postal?: unknown;
  zip?: unknown;
  city?: unknown;
  address?: unknown;
  street?: unknown;
}): NormalizedAddress {
  const country = normalizeCountry(customer.country);
  const stateInput = cleanRef(customer.state, 40);
  const postalInput = cleanRef(
    customer.postal ?? (customer as { zip?: unknown }).zip,
    20
  );
  return {
    country,
    stateInput,
    state: country === "US" ? normalizeUsState(stateInput) : stateInput,
    postalInput,
    postal: country === "US" ? normalizeUsPostal(postalInput) ?? "" : postalInput,
    city: cleanRef(customer.city, 80),
    street: cleanRef(
      customer.address ?? (customer as { street?: unknown }).street,
      200
    ),
    isUs: country === "US",
  };
}

export type AddressValidation = {
  missing: string[];
  invalid: string[];
};

/** 美国地址必须有可识别的州和合法 ZIP；city/street 建议提供但不强制。 */
export function validateUsAddress(
  address: NormalizedAddress
): AddressValidation {
  const missing: string[] = [];
  const invalid: string[] = [];

  if (!address.stateInput) {
    missing.push("state");
  } else if (!address.state) {
    invalid.push("state");
  }

  if (!address.postalInput) {
    missing.push("postal");
  } else if (!address.postal) {
    invalid.push("postal");
  }

  return { missing, invalid };
}

/* ------------------------------------------------------------------ */
/* 稳定短哈希（税务计算引用指纹，非加密用途）                            */
/* ------------------------------------------------------------------ */

export function fnv1a32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    // 32 位 FNV 质数乘法，使用 >>> 0 保持无符号。
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}
