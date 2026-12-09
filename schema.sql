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
  cancel_token TEXT,
  -- The delivery method as it was when the order was placed, and its fee.
  delivery_name TEXT,
  delivery_fee REAL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS orders_shop ON orders (shop_id, created_at);

-- Delivery methods a shop offers: a name and a fee (0 = free). A shop with none keeps
-- the plain page it had before.
CREATE TABLE IF NOT EXISTS delivery_methods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  fee REAL NOT NULL DEFAULT 0,
  active INTEGER DEFAULT 1,
  sort INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS delivery_shop ON delivery_methods (shop_id, active, sort);

-- Reports a merchant sends from the bot about a customer of a real order. Never shown to
-- the customer and never a block: it warns other merchants who get an order from the same
-- number, and it expires after six months (see src/flags.js).
CREATE TABLE IF NOT EXISTS customer_flags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  reported_by_shop_id INTEGER NOT NULL,
  order_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS flags_phone ON customer_flags (phone, expires_at);
-- One report per shop per number.
CREATE UNIQUE INDEX IF NOT EXISTS flags_once_per_shop ON customer_flags (reported_by_shop_id, phone);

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
