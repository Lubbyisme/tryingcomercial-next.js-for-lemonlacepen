/**
 * 纯函数自测：node scripts/checkout-totals.selftest.mjs
 * 不依赖任何测试框架；Node >= 22.6 可直接擦除类型运行 .ts。
 * 该 .mjs 不会进入 next build 的路由或类型检查。
 */
import assert from "node:assert/strict";

import {
  formatCents,
  fromCents,
  normalizeAddress,
  normalizeCountry,
  normalizeQuantity,
  normalizeUsPostal,
  normalizeUsState,
  resolveItem,
  shippingCentsFor,
  stableStringify,
  toCents,
  totalCentsFor,
  validateUsAddress,
} from "../lib/checkout-totals.ts";

const products = [
  {
    category: "bags",
    slug: "canvas-tote",
    name: "Canvas Tote",
    price: 36,
    pathHistory: ["accessories/old-tote"],
    variants: [
      { sku: "bags/canvas-tote", label: "Natural", price: null, active: true },
      { sku: "bags/canvas-tote--black", label: "Black", price: 38, active: true },
    ],
  },
  {
    category: "pens",
    slug: "gel-pen",
    name: "Gel Pen",
    price: 9,
    pathHistory: [],
    variants: [{ sku: "pens/gel-pen", label: "Standard", price: null, active: true }],
  },
];

/* 数量校验：仅接受 1–20 的整数。 */
assert.equal(normalizeQuantity(1), 1);
assert.equal(normalizeQuantity("20"), 20);
assert.equal(normalizeQuantity(0), null);
assert.equal(normalizeQuantity(21), null);
assert.equal(normalizeQuantity(1.5), null);
assert.equal(normalizeQuantity("abc"), null);
assert.equal(normalizeQuantity(undefined), null);

/* 金额与运费。 */
assert.equal(toCents(7.9), 790);
assert.equal(toCents(36.0), 3600);
assert.equal(fromCents(790), 7.9);
assert.equal(formatCents(3600), "36.00");

assert.equal(shippingCentsFor(toCents(36), 85, 7.9), 790);
assert.equal(shippingCentsFor(toCents(85), 85, 7.9), 0);
assert.equal(shippingCentsFor(toCents(100), 85, 7.9), 0);

const subtotalCents = 3600 + 3800;
const shippingCents = shippingCentsFor(subtotalCents, 85, 7.9);
const taxCents = 644; // 模拟 TaxJar 税额 $6.44
const totalCents = totalCentsFor(subtotalCents, shippingCents, taxCents);
assert.equal(subtotalCents, 7400);
assert.equal(shippingCents, 790); // 未满 85
assert.equal(totalCents, 7400 + 790 + 644);
assert.equal(fromCents(totalCents), 88.34);
// 勾稽：subtotal + shipping + tax === total（美分整数）
assert.equal(subtotalCents + shippingCents + taxCents, totalCents);

/* SKU 解析：直接 variant.sku。 */
const bySku = resolveItem(products, { sku: "bags/canvas-tote--black", qty: 1 });
assert.ok(bySku);
assert.equal(bySku.matchedBy, "sku");
assert.equal(bySku.variant.label, "Black");

/* 旧购物车：只有 category/slug，匹配默认 variant。 */
const legacy = resolveItem(products, { category: "bags", slug: "canvas-tote" });
assert.ok(legacy);
assert.equal(legacy.matchedBy, "legacy_path");
assert.equal(legacy.variant.sku, "bags/canvas-tote");

/* 只传形如 category/slug 的旧 sku 字符串，也能回退匹配。 */
const derived = resolveItem(products, { sku: "pens/gel-pen" });
assert.ok(derived);
assert.equal(derived.matchedBy, "sku");

/* 修改分类/slug 后，pathHistory 中的旧路径仍可解析。 */
const oldPath = resolveItem(products, {
  category: "accessories",
  slug: "old-tote",
});
assert.ok(oldPath);
assert.equal(oldPath.product.slug, "canvas-tote");
assert.equal(oldPath.matchedBy, "legacy_path");

/* 找不到商品返回 null。 */
assert.equal(
  resolveItem(products, { category: "nope", slug: "missing" }),
  null
);
assert.equal(resolveItem(products, { sku: "nope/missing" }), null);

/* 国家与地址规范化。 */
assert.equal(normalizeCountry("United States"), "US");
assert.equal(normalizeCountry("usa"), "US");
assert.equal(normalizeCountry("Germany"), "DE");
assert.equal(normalizeUsState("California"), "CA");
assert.equal(normalizeUsState("ca"), "CA");
assert.equal(normalizeUsState("Not A State"), "");
assert.equal(normalizeUsPostal("90002"), "90002");
assert.equal(normalizeUsPostal("90002-1234"), "90002-1234");
assert.equal(normalizeUsPostal("bad"), null);

const missingAddress = normalizeAddress({ country: "US" });
assert.deepEqual(validateUsAddress(missingAddress), {
  missing: ["state", "postal"],
  invalid: [],
});

const invalidZip = normalizeAddress({
  country: "US",
  state: "CA",
  postal: "XYZ",
});
assert.deepEqual(validateUsAddress(invalidZip), {
  missing: [],
  invalid: ["postal"],
});

const validAddress = normalizeAddress({
  country: "US",
  state: "California",
  postal: "90002",
  city: "Los Angeles",
  address: "1335 E 103rd St",
});
assert.equal(validAddress.state, "CA");
assert.equal(validAddress.postal, "90002");
assert.deepEqual(validateUsAddress(validAddress), { missing: [], invalid: [] });

const canada = normalizeAddress({
  country: "CA",
  state: "ON",
  postal: "M5V 2T6",
});
assert.equal(canada.isUs, false);

/* stableStringify 键序无关，保证税务引用指纹稳定。 */
assert.equal(
  stableStringify({ a: 1, b: [2, 3] }),
  stableStringify({ b: [2, 3], a: 1 })
);

console.log("checkout-totals selftest: all assertions passed");
