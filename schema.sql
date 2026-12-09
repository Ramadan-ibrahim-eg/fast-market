-- Fast Market schema. One row per shop, one row per product, one row per order.
CREATE TABLE IF NOT EXISTS shops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT,
  logo_file_id TEXT,
  theme TEXT DEFAULT '#0f766e',
  whatsapp TEXT,
  currency TEXT DEFAULT 'ج.م',
  telegram_user_id TEXT,
  listed INTEGER DEFAULT 1,
  demo INTEGER DEFAULT 0,
  paid INTEGER DEFAULT 0,
  order_no INTEGER DEFAULT 0,
  orders_token TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shops_tg ON shops (telegram_user_id);
-- The private key in the merchant's orders link (see src/orderspage.js).
CREATE UNIQUE INDEX IF NOT EXISTS shops_orders_token ON shops (orders_token);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  price REAL NOT NULL,
  image_file_id TEXT,
  active INTEGER DEFAULT 1,
  sort INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS products_shop ON products (shop_id, active, sort);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT,
  note TEXT,
  items_json TEXT NOT NULL,
  total REAL NOT NULL,
  status TEXT DEFAULT 'new',
  created_at TEXT NOT NULL,
  -- The secret handed to the customer's browser so he can cancel this order himself.
  cancel_token TEXT
);
CREATE INDEX IF NOT EXISTS orders_shop ON orders (shop_id, created_at);

CREATE TABLE IF NOT EXISTS link_tokens (
  token TEXT PRIMARY KEY,
  shop_id INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bot_state (
  telegram_user_id TEXT PRIMARY KEY,
  step TEXT NOT NULL,
  data TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS terms_accept (
  telegram_user_id TEXT PRIMARY KEY,
  accepted_at TEXT NOT NULL
);
