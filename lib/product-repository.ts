import {
  CATEGORIES,
  PRODUCTS,
  type Product as StaticProduct,
} from "@/lib/catalog";
import {
  getDb,
  loadStock,
  skuOf,
  type D1Like,
  type StockSnapshot,
} from "@/lib/inventory";
import { batchInChunks } from "@/lib/db-batch";
import type {
  CatalogProduct,
  ProductImage,
  ProductStatus,
  ProductVariant,
  VariantOption,
} from "@/lib/product-types";
import { isPubliclyVisible } from "@/lib/product-types";

/**
 * 商品目录仓储：
 * - 生产/预览（Cloudflare D1）读取后台维护的 products + product_variants；
 * - 本地没有 Cloudflare Context 或表尚未建立时，安全回退到 lib/catalog.ts。
 *
 * 旧商品的默认 variant SKU 固定为 category/slug，用来兼容 inventory、orders 和旧购物车。
 */

type ProductRow = {
  id: string;
  category: string;
  slug: string;
  name: string;
  collection: string | null;
  tag: string | null;
  summary: string | null;
  detail_json: string | null;
  specs_json: string | null;
  price: number;
  compare_at_price: number | null;
  compare_at_basis: string | null;
  art: string | null;
  images_json: string | null;
  status: ProductStatus;
  featured: number | null;
  checkout_url: string | null;
  seo_title: string | null;
  seo_description: string | null;
  country_of_origin: string | null;
  materials: string | null;
  weight_oz: number | null;
  dimensions: string | null;
  handling_time: string | null;
  preorder_date: string | null;
  age_grade: CatalogProduct["ageGrade"] | null;
  warning: string | null;
  final_sale: number | null;
  tax_code: string | null;
  path_history_json: string | null;
  compliance_confirmed_at: string | null;
  sort_order: number | null;
  created_at: string | null;
  updated_at: string | null;
};

type VariantRow = {
  id: string;
  product_id: string;
  sku: string;
  label: string | null;
  options_json: string | null;
  price: number | null;
  compare_at_price: number | null;
  checkout_url: string | null;
  image_ref: string | null;
  position: number | null;
  active: number | null;
};

const SCHEMA_READY_KEY = "__llpCatalogSchemaReady";

declare global {
  // eslint-disable-next-line no-var
  var __llpCatalogSchemaReady: Promise<void> | undefined;
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? "")).filter((item) => item.trim());
}

function asSpecs(value: unknown): { label: string; value: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as { label?: unknown; value?: unknown };
      const label = String(row.label ?? "").trim();
      const val = String(row.value ?? "").trim();
      return label ? { label, value: val } : null;
    })
    .filter((item): item is { label: string; value: string } => Boolean(item));
}

function asImages(value: unknown): ProductImage[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return { url: item, alt: "" };
      if (!item || typeof item !== "object") return null;
      const row = item as { key?: unknown; url?: unknown; alt?: unknown };
      const url = String(row.url ?? "").trim();
      if (!url) return null;
      return {
        key: row.key ? String(row.key) : undefined,
        url,
        alt: String(row.alt ?? ""),
      };
    })
    .filter((item): item is ProductImage => Boolean(item));
}

function mapVariant(
  row: VariantRow,
  stock: Record<string, StockSnapshot>
): ProductVariant {
  return {
    id: row.id,
    sku: row.sku,
    label: row.label || "Standard",
    options: parseJson<VariantOption>(row.options_json, {}),
    price: typeof row.price === "number" ? row.price : null,
    compareAtPrice:
      typeof row.compare_at_price === "number" ? row.compare_at_price : null,
    checkoutUrl: row.checkout_url || null,
    imageRef: row.image_ref || null,
    position: row.position ?? 0,
    active: row.active !== 0,
    stock: stock[row.sku] ?? null,
  };
}

function mapProduct(
  row: ProductRow,
  variantRows: VariantRow[],
  stock: Record<string, StockSnapshot>,
  options: { includeInactiveVariants?: boolean } = {}
): CatalogProduct {
  const variants = variantRows
    .filter((variant) => variant.product_id === row.id)
    .filter((variant) => options.includeInactiveVariants || variant.active !== 0)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((variant) => mapVariant(variant, stock));

  const stockValues = variants
    .map((variant) => variant.stock)
    .filter((item): item is VariantStockShape => Boolean(item));

  return {
    id: row.id,
    slug: row.slug,
    category: row.category,
    name: row.name,
    price: row.price,
    art: row.art || "art--paper",
    tag: row.tag || "",
    summary: row.summary || "",
    detail: asStringArray(parseJson<unknown>(row.detail_json, [])),
    specs: asSpecs(parseJson<unknown>(row.specs_json, [])),
    status: row.status,
    featured: row.featured === 1,
    checkoutUrl: row.checkout_url || null,
    collection: row.collection || "",
    compareAtPrice: row.compare_at_price,
    compareAtBasis: row.compare_at_basis,
    images: asImages(parseJson<unknown>(row.images_json, [])),
    variants,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    countryOfOrigin: row.country_of_origin || "China",
    materials: row.materials || "",
    weightOz: row.weight_oz,
    dimensions: row.dimensions || "",
    handlingTime: row.handling_time || "",
    preorderDate: row.preorder_date || "",
    ageGrade: row.age_grade || "general",
    warning: row.warning || "",
    finalSale: row.final_sale === 1,
    taxCode: row.tax_code || "",
    pathHistory: asStringArray(parseJson<unknown>(row.path_history_json, [])),
    complianceConfirmedAt: row.compliance_confirmed_at,
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    stockTotal: stockValues.length
      ? stockValues.reduce((sum, item) => sum + item.onHand, 0)
      : undefined,
    availableTotal: stockValues.length
      ? stockValues.reduce((sum, item) => sum + item.available, 0)
      : undefined,
  };
}

type VariantStockShape = StockSnapshot;

export function staticProductToCatalog(product: StaticProduct): CatalogProduct {
  const sku = skuOf(product.category, product.slug);
  return {
    ...product,
    id: `static:${sku}`,
    status: product.status,
    collection: "",
    compareAtPrice: null,
    compareAtBasis: "",
    images: [],
    variants: [
      {
        id: `static-variant:${sku}`,
        sku,
        label: "Standard",
        options: {},
        price: null,
        compareAtPrice: null,
        checkoutUrl: product.checkoutUrl,
        imageRef: null,
        position: 0,
        active: true,
        stock: null,
      },
    ],
    checkoutUrl: product.checkoutUrl ?? null,
    seoTitle: null,
    seoDescription: null,
    countryOfOrigin: "China",
    materials: "",
    weightOz: null,
    dimensions: "",
    handlingTime: "",
    preorderDate: "",
    ageGrade: "general",
    warning: "",
    finalSale: product.category === "mystery-box",
    taxCode: "",
    pathHistory: [],
    complianceConfirmedAt: null,
    sortOrder: PRODUCTS.indexOf(product),
    createdAt: null,
    updatedAt: null,
    stockTotal: undefined,
    availableTotal: undefined,
  };
}

export function fallbackCatalog(): CatalogProduct[] {
  return PRODUCTS.map(staticProductToCatalog);
}

async function tableColumns(db: D1Like, table: string): Promise<Set<string>> {
  const result = await db.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>();
  return new Set((result.results ?? []).map((row) => row.name));
}

async function addColumn(
  db: D1Like,
  table: string,
  column: string,
  definition: string
) {
  const columns = await tableColumns(db, table);
  if (columns.size > 0 && !columns.has(column)) {
    await db
      .prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
      .run();
  }
}

const CREATE_SQL = `
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  collection TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  detail_json TEXT NOT NULL DEFAULT '[]',
  specs_json TEXT NOT NULL DEFAULT '[]',
  price REAL NOT NULL,
  compare_at_price REAL,
  compare_at_basis TEXT NOT NULL DEFAULT '',
  art TEXT NOT NULL DEFAULT 'art--paper',
  images_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft',
  featured INTEGER NOT NULL DEFAULT 0,
  checkout_url TEXT,
  seo_title TEXT,
  seo_description TEXT,
  country_of_origin TEXT NOT NULL DEFAULT 'China',
  materials TEXT NOT NULL DEFAULT '',
  weight_oz REAL,
  dimensions TEXT NOT NULL DEFAULT '',
  handling_time TEXT NOT NULL DEFAULT '',
  preorder_date TEXT NOT NULL DEFAULT '',
  age_grade TEXT NOT NULL DEFAULT 'general',
  warning TEXT NOT NULL DEFAULT '',
  final_sale INTEGER NOT NULL DEFAULT 0,
  tax_code TEXT NOT NULL DEFAULT '',
  path_history_json TEXT NOT NULL DEFAULT '[]',
  compliance_confirmed_at TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(category, slug)
);

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT 'Standard',
  options_json TEXT NOT NULL DEFAULT '{}',
  price REAL,
  compare_at_price REAL,
  checkout_url TEXT,
  image_ref TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_product_variants_product
  ON product_variants(product_id, position);

CREATE TABLE IF NOT EXISTS inventory (
  sku TEXT PRIMARY KEY,
  on_hand INTEGER NOT NULL DEFAULT 0,
  low_stock_at INTEGER NOT NULL DEFAULT 3,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  postal TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL DEFAULT '[]',
  subtotal REAL NOT NULL DEFAULT 0,
  shipping REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  tax_rate REAL,
  tax_jurisdiction TEXT NOT NULL DEFAULT '',
  tax_reference TEXT NOT NULL DEFAULT '',
  total REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending',
  paypal_order_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS returns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  condition TEXT NOT NULL DEFAULT 'resale',
  restocked INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rate_limit (
  key TEXT NOT NULL,
  ts INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_key_ts ON rate_limit(key, ts);

CREATE TABLE IF NOT EXISTS stock_reservations (
  order_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  status TEXT NOT NULL DEFAULT 'held',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (order_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_stock_reservations_active
  ON stock_reservations(sku, status, expires_at);

CREATE TABLE IF NOT EXISTS admin_sessions (
  jti TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT,
  ip_hash TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires
  ON admin_sessions(expires_at);
`;

export async function ensureCatalogSchema(db: D1Like): Promise<void> {
  if (!globalThis[SCHEMA_READY_KEY]) {
    globalThis[SCHEMA_READY_KEY] = (async () => {
      // D1 一次执行一条 DDL 最稳妥。
      const statements = CREATE_SQL.split(";")
        .map((statement) => statement.trim())
        .filter(Boolean);
      for (const statement of statements) {
        await db.prepare(statement).run();
      }

      // 兼容早期手工创建的旧表。
      await addColumn(db, "orders", "state", "TEXT NOT NULL DEFAULT ''");
      await addColumn(db, "orders", "paid_at", "TEXT");
      await addColumn(db, "orders", "paypal_order_id", "TEXT");
      await addColumn(db, "orders", "tax_amount", "REAL NOT NULL DEFAULT 0");
      await addColumn(db, "orders", "tax_rate", "REAL");
      await addColumn(db, "orders", "tax_jurisdiction", "TEXT NOT NULL DEFAULT ''");
      await addColumn(db, "orders", "tax_reference", "TEXT NOT NULL DEFAULT ''");
      await addColumn(db, "products", "compare_at_basis", "TEXT NOT NULL DEFAULT ''");

      await backfillPendingReservationsOnce(db);
      await seedCatalogOnce(db);
    })().catch((error) => {
      globalThis[SCHEMA_READY_KEY] = undefined;
      throw error;
    });
  }
  await globalThis[SCHEMA_READY_KEY];
}

/** 一次性把上线瞬间仍有效的旧 pending 订单占用迁移到预留台账。 */
async function backfillPendingReservationsOnce(db: D1Like) {
  const marker = await db
    .prepare("SELECT value FROM app_settings WHERE key = ?")
    .bind("reservations_backfill_v1")
    .first<{ value: string }>();
  if (marker?.value === "done") return;

  const pending = await db
    .prepare(
      `SELECT id, items, created_at
         FROM orders
        WHERE status = 'pending'
          AND created_at >= datetime('now', '-15 minutes')`
    )
    .all<{ id: string; items: string | null; created_at: string }>();

  const statements = [];
  for (const order of pending.results ?? []) {
    const items = parseJson<
      { sku?: string; category?: string; slug?: string; qty?: number }[]
    >(order.items, []);
    const merged = new Map<string, number>();
    for (const item of items) {
      const sku =
        item.sku ||
        (item.category && item.slug ? skuOf(item.category, item.slug) : "");
      if (!sku) continue;
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      merged.set(sku, (merged.get(sku) ?? 0) + qty);
    }
    for (const [sku, qty] of merged) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO stock_reservations
              (order_id, sku, qty, status, expires_at, created_at, updated_at)
             VALUES (?, ?, ?, 'held', datetime(?, '+15 minutes'), datetime('now'), datetime('now'))`
          )
          .bind(order.id, sku, qty, order.created_at)
      );
    }
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('reservations_backfill_v1', 'done', datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = 'done', updated_at = datetime('now')`
      )
  );

  await batchInChunks(db, statements);
}

async function seedCatalogOnce(db: D1Like) {
  const marker = await db
    .prepare("SELECT value FROM app_settings WHERE key = ?")
    .bind("catalog_seed_v1")
    .first<{ value: string }>();
  if (marker?.value === "done") return;

  const statements = [];
  for (const [index, product] of PRODUCTS.entries()) {
    const id = `legacy_${product.category}_${product.slug}`;
    const sku = skuOf(product.category, product.slug);
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO products (
            id, category, slug, name, collection, tag, summary, detail_json, specs_json,
            price, compare_at_price, art, images_json, status, featured, checkout_url,
            country_of_origin, materials, handling_time, age_grade, warning, final_sale,
            tax_code, path_history_json, sort_order, compliance_confirmed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          id,
          product.category,
          product.slug,
          product.name,
          "First Collection",
          product.tag,
          product.summary,
          JSON.stringify(product.detail),
          JSON.stringify(product.specs),
          product.price,
          null,
          product.art,
          "[]",
          // 用户已确认：旧商品直接上架；库存默认 0，前台显示售罄。
          "active",
          product.featured ? 1 : 0,
          product.checkoutUrl ?? null,
          "China",
          "",
          "",
          "general",
          "",
          product.category === "mystery-box" ? 1 : 0,
          "",
          "[]",
          index,
          null
        )
    );

    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO product_variants
            (id, product_id, sku, label, options_json, price, position, active)
           VALUES (?, ?, ?, 'Standard', '{}', NULL, 0, 1)`
        )
        .bind(`legacyvar_${product.category}_${product.slug}`, id, sku)
    );

    // 已有库存行绝不覆盖；新 SKU 默认 0。
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO inventory (sku, on_hand, low_stock_at, updated_at)
           VALUES (?, 0, 3, datetime('now'))`
        )
        .bind(sku)
    );
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('catalog_seed_v1', 'done', datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = 'done', updated_at = datetime('now')`
      )
  );

  // 商品、SKU、库存和种子标记按块写入；13 个初始商品通常在同一 batch 内。
  await batchInChunks(db, statements);
}

async function readCatalogRows(
  db: D1Like,
  options: { includeHidden?: boolean; includeInactiveVariants?: boolean } = {}
): Promise<CatalogProduct[]> {
  await ensureCatalogSchema(db);

  const productResult = await db
    .prepare(
      `SELECT * FROM products
       ${options.includeHidden ? "" : "WHERE status IN ('active','preorder','upcoming')"}
       ORDER BY sort_order ASC, category ASC, name ASC`
    )
    .all<ProductRow>();

  const variantResult = await db
    .prepare("SELECT * FROM product_variants ORDER BY position ASC, rowid ASC")
    .all<VariantRow>();

  const stockList = await loadStock(db).catch(() => [] as StockSnapshot[]);
  const stock = Object.fromEntries(stockList.map((row) => [row.sku, row]));

  const variantRows = variantResult.results ?? [];
  return (productResult.results ?? []).map((row) =>
    mapProduct(row, variantRows, stock, options)
  );
}

export async function listCatalog(options: { category?: string } = {}) {
  const db = getDb();
  if (!db) {
    const items = fallbackCatalog();
    return options.category
      ? items.filter((item) => item.category === options.category)
      : items;
  }

  try {
    const items = await readCatalogRows(db);
    return options.category
      ? items.filter((item) => item.category === options.category)
      : items;
  } catch (error) {
    console.error("[catalog] D1 read failed, using static catalog", error);
    const items = fallbackCatalog();
    return options.category
      ? items.filter((item) => item.category === options.category)
      : items;
  }
}

export async function listAdminProducts(filters?: {
  q?: string;
  category?: string;
  status?: string;
  collection?: string;
}): Promise<CatalogProduct[] | null> {
  const db = getDb();
  if (!db) return null;
  await ensureCatalogSchema(db);
  let items = await readCatalogRows(db, {
    includeHidden: true,
    includeInactiveVariants: true,
  });

  const q = filters?.q?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.variants.some((variant) => variant.sku.toLowerCase().includes(q))
    );
  }
  if (filters?.category) {
    items = items.filter((item) => item.category === filters.category);
  }
  if (filters?.status) {
    items = items.filter((item) => item.status === filters.status);
  }
  if (filters?.collection) {
    items = items.filter(
      (item) => (item.collection || "").toLowerCase() === filters.collection!.toLowerCase()
    );
  }
  return items;
}

export async function getProductById(id: string): Promise<CatalogProduct | null> {
  const db = getDb();
  if (!db) {
    return fallbackCatalog().find((item) => item.id === id) ?? null;
  }
  await ensureCatalogSchema(db);
  const rows = await readCatalogRows(db, {
    includeHidden: true,
    includeInactiveVariants: true,
  });
  return rows.find((item) => item.id === id) ?? null;
}

export type ProductPathMatch = {
  product: CatalogProduct;
  redirectedFrom?: { category: string; slug: string };
};

export async function getProductByPath(
  category: string,
  slug: string,
  options: { includeHidden?: boolean } = {}
): Promise<ProductPathMatch | null> {
  const items = options.includeHidden
    ? ((await listAdminProducts()) ?? [])
    : await listCatalog();

  const current = items.find(
    (item) => item.category === category && item.slug === slug
  );
  if (current) return { product: current };

  const legacyKey = skuOf(category, slug);
  for (const product of items) {
    if (product.pathHistory.includes(legacyKey)) {
      return { product, redirectedFrom: { category, slug } };
    }
  }

  // 静态回退时仍可直接命中旧商品。
  if (!getDb()) {
    const fallback = fallbackCatalog().find(
      (item) => item.category === category && item.slug === slug
    );
    if (fallback) return { product: fallback };
  }

  return null;
}

export async function listCollectionNames(): Promise<string[]> {
  const items = await listAdminProducts().catch(() => null);
  if (!items) return [];
  return [...new Set(items.map((item) => item.collection?.trim()).filter(Boolean))] as string[];
}

export function categoryExists(slug: string) {
  return CATEGORIES.some((category) => category.slug === slug);
}

export { isPubliclyVisible };
