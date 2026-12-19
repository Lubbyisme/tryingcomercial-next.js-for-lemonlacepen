/**
 * 服务端 TaxJar SmartCalcs client（POST /v2/taxes）。
 *
 * 环境变量：
 * - TAXJAR_API_KEY：TaxJar token；缺失时美国报价必须失败关闭。
 * - TAXJAR_ENV：sandbox（默认）| production。
 *   TaxJar 官方为 sandbox 提供独立域名 https://api.sandbox.taxjar.com/v2/，
 *   production 使用 https://api.taxjar.com/v2/；两种 token 不通用。
 * - TAXJAR_FROM_COUNTRY/ZIP/STATE/CITY/STREET：发货地（from_*）。
 *
 * 安全约定：
 * - API key 只出现在 Authorization 请求头，绝不写入日志、错误信息或响应。
 * - 税务接口异常统一抛 TaxServiceError，由路由映射为可展示的错误码。
 */

export type TaxServiceErrorCode =
  | "tax_not_configured"
  | "tax_provider_error";

export type TaxServiceErrorDetails = {
  reason?: string;
  providerStatus?: number;
  missing?: string[];
};

export class TaxServiceError extends Error {
  readonly code: TaxServiceErrorCode;
  readonly safeMessage: string;
  readonly details?: TaxServiceErrorDetails;

  constructor(
    code: TaxServiceErrorCode,
    safeMessage: string,
    details?: TaxServiceErrorDetails
  ) {
    // Error.message 只保存不含密钥的安全信息，便于服务端日志排查。
    super(`${code}: ${safeMessage}`);
    this.name = "TaxServiceError";
    this.code = code;
    this.safeMessage = safeMessage;
    this.details = details;
  }
}

export type TaxJarEnvironment = "sandbox" | "production";

const TAXJAR_TAXES_URL: Record<TaxJarEnvironment, string> = {
  sandbox: "https://api.sandbox.taxjar.com/v2/taxes",
  production: "https://api.taxjar.com/v2/taxes",
};

const DEFAULT_TIMEOUT_MS = 8000;

export type TaxJarAddress = {
  country?: string;
  state?: string;
  zip?: string;
  city?: string;
  street?: string;
};

export type TaxJarLineInput = {
  /** 报价行唯一标识；使用稳定变体 SKU。 */
  id: string;
  quantity: number;
  /** 单件价格（美元，不含数量）。 */
  unitPrice: number;
  /** TaxJar 商品税分类；普通应税商品可留空。 */
  productTaxCode?: string | null;
};

export type CalculateUsSalesTaxInput = {
  to: TaxJarAddress;
  /** 商品小计（不含运费、折扣），美元。 */
  amount: number;
  /** 运费，美元；免运费传 0。 */
  shipping: number;
  lines: TaxJarLineInput[];
};

export type TaxJurisdiction = {
  country: string;
  state: string;
  county: string;
  city: string;
  /** 可直接展示/入库的辖区字符串。 */
  label: string;
};

export type TaxCalculation = {
  provider: "taxjar";
  environment: TaxJarEnvironment;
  /** 四舍五入到美分的应缴税额。 */
  amountToCollect: number;
  /** TaxJar 返回的综合税率（小数，例如 0.0875 表示 8.75%）。 */
  rate: number;
  jurisdiction: TaxJurisdiction;
  /**
   * 计算引用。注意：TaxJar /v2/taxes 是实时试算接口，响应不提供唯一交易号；
   * 这里用辖区 + 请求/结果指纹生成稳定可追溯引用，并把完整 tax 响应放在 raw，
   * 供订单保存与对账（Task 9）。
   */
  reference: string;
  hasNexus: boolean;
  taxSource: string;
  /** TaxJar `tax` 原始响应；不要直接透传给浏览器。 */
  raw: unknown;
};

export type CalculateOptions = {
  apiKey?: string;
  environment?: string;
  /** 主要用于测试注入环境变量；默认读取 process.env。 */
  env?: Record<string, string | undefined>;
  /** 覆盖/注入发货地；默认读取 TAXJAR_FROM_*。 */
  from?: TaxJarAddress;
  /** 覆盖完整 /v2/taxes 地址（本地 fixture / 代理测试）。 */
  endpoint?: string;
  /** 注入 fetch（测试 mock）。 */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

function resolveEnvironment(value: string | undefined): TaxJarEnvironment {
  const normalized = (value ?? "sandbox").trim().toLowerCase();
  return normalized === "production" || normalized === "live"
    ? "production"
    : "sandbox";
}

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function readFromAddress(
  env: Record<string, string | undefined>
): TaxJarAddress & { missing: string[] } {
  const address: TaxJarAddress = {
    // 品牌默认从美国发货；州和邮编必须由部署环境提供。
    country: env.TAXJAR_FROM_COUNTRY?.trim() || "US",
    state: env.TAXJAR_FROM_STATE?.trim() || "",
    zip: env.TAXJAR_FROM_ZIP?.trim() || "",
    city: env.TAXJAR_FROM_CITY?.trim() || "",
    street: env.TAXJAR_FROM_STREET?.trim() || "",
  };
  const missing: string[] = [];
  if (!address.state) missing.push("TAXJAR_FROM_STATE");
  if (!address.zip) missing.push("TAXJAR_FROM_ZIP");
  return { ...address, missing };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringField(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value.trim() : "";
}

function slugifyPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

function jurisdictionLabel(parts: {
  country: string;
  state: string;
  county: string;
  city: string;
}): string {
  const ordered = [parts.city, parts.county, parts.state, parts.country];
  const seen = new Set<string>();
  const labelParts: string[] = [];
  for (const part of ordered) {
    const value = part.trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    labelParts.push(value);
  }
  return labelParts.join(", ");
}

/** 与 lib/checkout-totals.ts 的 stableStringify 同思路；此处内置以保持本文件零相对依赖。 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function fnv1a32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

function extractProviderDetail(data: unknown): string {
  if (!isRecord(data)) return "";
  const raw =
    (typeof data.detail === "string" && data.detail) ||
    (typeof data.error === "string" && data.error) ||
    "";
  // 去掉换行/控制字符并截断，避免把超大响应体透传给前端或日志。
  return raw.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, 160);
}

/**
 * 计算一个美国收货地址的销售税。
 * 缺少 API key / 发货地配置：TaxServiceError(code=tax_not_configured)。
 * 网络、超时、非 2xx、响应格式异常：TaxServiceError(code=tax_provider_error)。
 */
export async function calculateUsSalesTax(
  input: CalculateUsSalesTaxInput,
  options: CalculateOptions = {}
): Promise<TaxCalculation> {
  const env = options.env ?? process.env;
  const environment = resolveEnvironment(
    options.environment ?? env.TAXJAR_ENV
  );

  const apiKey = (options.apiKey ?? env.TAXJAR_API_KEY ?? "").trim();
  if (!apiKey) {
    throw new TaxServiceError(
      "tax_not_configured",
      "US sales tax is unavailable because TaxJar is not configured.",
      { reason: "missing_api_key" }
    );
  }

  const from = options.from
    ? {
        country: options.from.country?.trim() || "US",
        state: options.from.state?.trim() || "",
        zip: options.from.zip?.trim() || "",
        city: options.from.city?.trim() || "",
        street: options.from.street?.trim() || "",
      }
    : readFromAddress(env);

  const missingFrom: string[] = [];
  if (!from.state) missingFrom.push("TAXJAR_FROM_STATE");
  if (!from.zip) missingFrom.push("TAXJAR_FROM_ZIP");
  if (missingFrom.length > 0) {
    throw new TaxServiceError(
      "tax_not_configured",
      "TaxJar ship-from address is incomplete.",
      { reason: "origin_address_incomplete", missing: missingFrom }
    );
  }

  const to = input.to ?? {};
  const toCountry = (to.country?.trim() || "US").toUpperCase();
  const toState = to.state?.trim() ?? "";
  const toZip = to.zip?.trim() ?? "";
  if (toCountry !== "US" || !toState || !toZip) {
    // 正常路由会先用 validateUsAddress 拦截；这里是防御性检查。
    throw new Error("calculateUsSalesTax requires a US state and ZIP code");
  }

  const lines = Array.isArray(input.lines) ? input.lines : [];
  const payload = {
    from_country: from.country,
    from_zip: from.zip,
    from_state: from.state,
    from_city: from.city || undefined,
    from_street: from.street || undefined,
    to_country: "US",
    to_zip: toZip,
    to_state: toState,
    to_city: to.city?.trim() || undefined,
    to_street: to.street?.trim() || undefined,
    amount: roundMoney(input.amount),
    shipping: roundMoney(input.shipping),
    line_items: lines.map((line, index) => ({
      id: String(line.id || `line_${index + 1}`),
      quantity: Math.max(1, Math.trunc(line.quantity) || 1),
      unit_price: roundMoney(line.unitPrice),
      product_tax_code: line.productTaxCode?.trim() || undefined,
    })),
  };

  const endpoint =
    options.endpoint?.trim() ||
    env.TAXJAR_TAXES_URL?.trim() ||
    TAXJAR_TAXES_URL[environment];
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs =
    Number.isFinite(options.timeoutMs) && (options.timeoutMs ?? 0) > 0
      ? (options.timeoutMs as number)
      : DEFAULT_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      // 报价必须每次读取最新税率，不能命中 Next/fetch 缓存。
      cache: "no-store",
    });
  } catch (error) {
    if (controller.signal.aborted) {
      console.error("[taxjar] calculation timed out", {
        environment,
        timeoutMs,
      });
      throw new TaxServiceError(
        "tax_provider_error",
        "Tax calculation timed out. Please try again.",
        { reason: "timeout" }
      );
    }
    console.error("[taxjar] request failed before response", {
      environment,
      errorName: error instanceof Error ? error.name : typeof error,
    });
    throw new TaxServiceError(
      "tax_provider_error",
      "The tax service is temporarily unreachable. Please try again.",
      { reason: "network_error" }
    );
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text().catch(() => "");
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as unknown;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const detail = extractProviderDetail(parsed);
    console.error("[taxjar] calculation rejected", {
      environment,
      providerStatus: response.status,
      detail: detail || "(no error detail)",
    });

    const safeMessage =
      response.status === 401 || response.status === 403
        ? "Tax service credentials were rejected by the provider."
        : response.status === 422
          ? detail
            ? `The address or items could not be taxed: ${detail}`
            : "The tax service could not validate the address or items."
          : detail
            ? `The tax service returned an error: ${detail}`
            : "The tax service returned an error. Please try again.";

    throw new TaxServiceError("tax_provider_error", safeMessage, {
      providerStatus: response.status,
    });
  }

  const tax = isRecord(parsed) && isRecord(parsed.tax) ? parsed.tax : null;
  const amountToCollect = Number(tax?.amount_to_collect);
  const rate = Number(tax?.rate);

  if (
    !tax ||
    !Number.isFinite(amountToCollect) ||
    !Number.isFinite(rate)
  ) {
    console.error("[taxjar] unexpected response shape", {
      environment,
      hasTaxObject: Boolean(tax),
    });
    throw new TaxServiceError(
      "tax_provider_error",
      "The tax service response could not be read.",
      { reason: "unexpected_response" }
    );
  }

  const jurisdictions = isRecord(tax.jurisdictions)
    ? tax.jurisdictions
    : {};

  const jurisdiction: TaxJurisdiction = {
    country: stringField(jurisdictions, "country") || toCountry,
    state: stringField(jurisdictions, "state") || toState,
    county: stringField(jurisdictions, "county"),
    city: stringField(jurisdictions, "city") || to.city?.trim() || "",
    label: "",
  };
  jurisdiction.label = jurisdictionLabel(jurisdiction);

  const taxSource = stringField(tax, "tax_source");
  const roundedTax = roundMoney(amountToCollect);

  const fingerprintSource = stableStringify({
    v: 1,
    environment,
    to: {
      country: toCountry,
      state: toState,
      zip: toZip,
      city: to.city?.trim() || "",
      street: to.street?.trim() || "",
    },
    amount: payload.amount,
    shipping: payload.shipping,
    lines: payload.line_items,
    result: { amount: roundedTax, rate },
    source: taxSource,
  });

  const geo = [
    jurisdiction.country,
    jurisdiction.state,
    jurisdiction.county,
    jurisdiction.city,
  ]
    .map(slugifyPart)
    .filter(Boolean)
    .join("-")
    .slice(0, 90);

  const reference = [
    "taxjar",
    environment,
    slugifyPart(taxSource) || "calc",
    geo || "us",
    fnv1a32(fingerprintSource),
  ]
    .join(":")
    .slice(0, 180);

  return {
    provider: "taxjar",
    environment,
    amountToCollect: roundedTax,
    rate,
    jurisdiction,
    reference,
    hasNexus: tax.has_nexus === true,
    taxSource,
    raw: tax,
  };
}
