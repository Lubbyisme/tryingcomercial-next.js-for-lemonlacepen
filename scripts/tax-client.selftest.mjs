/**
 * TaxJar client 失败关闭 + 响应映射自测（mock fetch，不发真实网络请求）：
 *   node scripts/tax-client.selftest.mjs
 * 需要真实 TAXJAR_API_KEY 才能做 TaxJar sandbox 端到端联调（见 Task 8 TR-8.1）。
 */
import assert from "node:assert/strict";

import {
  TaxServiceError,
  calculateUsSalesTax,
} from "../lib/tax.ts";

const SECRET = "sandbox_test_secret_123456";
const from = {
  country: "US",
  state: "CA",
  zip: "92093",
  city: "La Jolla",
  street: "9500 Gilman Drive",
};
const input = {
  to: {
    country: "US",
    state: "CA",
    zip: "90002",
    city: "Los Angeles",
    street: "1335 E 103rd St",
  },
  amount: 74,
  shipping: 7.9,
  lines: [
    { id: "bags/canvas-tote", quantity: 1, unitPrice: 36, productTaxCode: "20010" },
    { id: "bags/canvas-tote--black", quantity: 1, unitPrice: 38 },
  ],
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function expectTaxError(promise, code) {
  try {
    await promise;
    assert.fail(`expected TaxServiceError ${code}`);
  } catch (error) {
    assert.ok(error instanceof TaxServiceError, "must be TaxServiceError");
    assert.equal(error.code, code);
    return error;
  }
}

/* 1. 缺少 API key：tax_not_configured，且不会发出请求。 */
let fetchCalled = false;
const missingKeyError = await expectTaxError(
  calculateUsSalesTax(input, {
    apiKey: "",
    env: {},
    from,
    fetchImpl: async () => {
      fetchCalled = true;
      return jsonResponse({});
    },
  }),
  "tax_not_configured"
);
assert.equal(missingKeyError.details?.reason, "missing_api_key");
assert.equal(fetchCalled, false);

/* 2. 发货地不完整：同样按 tax_not_configured 失败关闭。 */
const originError = await expectTaxError(
  calculateUsSalesTax(input, {
    apiKey: SECRET,
    env: {},
    from: { country: "US" },
    fetchImpl: async () => jsonResponse({}),
  }),
  "tax_not_configured"
);
assert.deepEqual(originError.details?.missing, [
  "TAXJAR_FROM_STATE",
  "TAXJAR_FROM_ZIP",
]);

/* 3. 成功响应映射 + 请求契约 + 引用稳定性。 */
let captured = null;
const successFixture = {
  tax: {
    order_total_amount: 81.9,
    shipping: 7.9,
    taxable_amount: 74,
    amount_to_collect: 6.44,
    rate: 0.0875,
    has_nexus: true,
    freight_taxable: false,
    tax_source: "destination",
    jurisdictions: {
      country: "US",
      state: "CA",
      county: "LOS ANGELES COUNTY",
      city: "LOS ANGELES",
    },
  },
};

const mockFetch = async (url, init) => {
  captured = { url, init };
  return jsonResponse(successFixture);
};

const result = await calculateUsSalesTax(input, {
  apiKey: SECRET,
  env: { TAXJAR_ENV: "sandbox" },
  from,
  fetchImpl: mockFetch,
});

assert.equal(captured.url, "https://api.sandbox.taxjar.com/v2/taxes");
assert.equal(captured.init.method, "POST");
assert.equal(captured.init.headers.Authorization, `Bearer ${SECRET}`);
const requestBody = JSON.parse(captured.init.body);
assert.equal(requestBody.to_zip, "90002");
assert.equal(requestBody.from_state, "CA");
assert.equal(requestBody.amount, 74);
assert.equal(requestBody.shipping, 7.9);
assert.equal(requestBody.line_items.length, 2);
assert.equal(requestBody.line_items[0].product_tax_code, "20010");
assert.equal(requestBody.line_items[1].product_tax_code, undefined);

assert.equal(result.amountToCollect, 6.44);
assert.equal(result.rate, 0.0875);
assert.equal(result.jurisdiction.state, "CA");
assert.match(result.jurisdiction.label, /LOS ANGELES/);
assert.match(result.reference, /^taxjar:sandbox:destination:us-ca/);
assert.equal(result.hasNexus, true);
assert.ok(result.raw && typeof result.raw === "object");
assert.ok(!result.reference.includes(SECRET));

const second = await calculateUsSalesTax(input, {
  apiKey: SECRET,
  env: { TAXJAR_ENV: "sandbox" },
  from,
  fetchImpl: mockFetch,
});
assert.equal(second.reference, result.reference);

/* 4. production 环境切换正式 endpoint。 */
let productionUrl = "";
await calculateUsSalesTax(input, {
  apiKey: SECRET,
  environment: "production",
  from,
  fetchImpl: async (url) => {
    productionUrl = url;
    return jsonResponse(successFixture);
  },
});
assert.equal(productionUrl, "https://api.taxjar.com/v2/taxes");

/* 5. TaxJar 500：tax_provider_error（502 映射在路由层），错误不含密钥。 */
const providerError = await expectTaxError(
  calculateUsSalesTax(input, {
    apiKey: SECRET,
    env: {},
    from,
    fetchImpl: async () =>
      jsonResponse({ error: "Server Error", detail: "boom" }, 500),
  }),
  "tax_provider_error"
);
assert.equal(providerError.details?.providerStatus, 500);
assert.match(providerError.safeMessage, /boom/);
assert.ok(!providerError.safeMessage.includes(SECRET));
assert.ok(!String(providerError).includes(SECRET));

/* 6. 超时：AbortController 触发后返回 tax_provider_error/timeout。 */
const hangingFetch = (_url, init) =>
  new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () => {
      const error = new Error("aborted");
      error.name = "AbortError";
      reject(error);
    });
  });

const timeoutError = await expectTaxError(
  calculateUsSalesTax(input, {
    apiKey: SECRET,
    env: {},
    from,
    fetchImpl: hangingFetch,
    timeoutMs: 20,
  }),
  "tax_provider_error"
);
assert.equal(timeoutError.details?.reason, "timeout");

/* 7. 200 但响应结构异常：tax_provider_error。 */
await expectTaxError(
  calculateUsSalesTax(input, {
    apiKey: SECRET,
    env: {},
    from,
    fetchImpl: async () => jsonResponse({ unexpected: true }),
  }),
  "tax_provider_error"
);

console.log("tax-client selftest: all assertions passed");
