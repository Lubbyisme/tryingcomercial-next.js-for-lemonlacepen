-- Lemonlacepen product catalog + operations schema
-- Cloudflare D1 / SQLite.
--
-- 新库可直接在 Cloudflare D1 Console 或 `wrangler d1 execute` 执行本文件。
-- 已有 inventory / orders / returns 表的生产库无需手动补列：
-- 应用首次打开 /admin 或请求商品目录时，lib/product-repository.ts
-- 会通过 PRAGMA + ALTER TABLE 幂等补齐旧表缺失列。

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
  paid_at TEXT,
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

-- 首次部署后，应用会把 lib/catalog.ts 中的 13 个商品一次性种子为 active、
-- 默认 SKU = category/slug、库存 0；已有 inventory.on_hand 不会被覆盖。
-- 种子完成后 app_settings.catalog_seed_v1 = done，不会在运营者清空商品后复活数据。
