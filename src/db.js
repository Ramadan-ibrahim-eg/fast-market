// Reads for the public store page. A shop is public when it is listed and has at
// least one active product; otherwise its page returns 404.
export async function getShop(db, slug) {
  const shop = await db.prepare(
    'SELECT id, slug, name, tagline, logo_file_id, theme, whatsapp, currency, telegram_user_id, listed, paid FROM shops WHERE slug = ?'
  ).bind(slug).first();
  if (!shop || !shop.listed) return null;
  const { results } = await db.prepare(
    'SELECT id, name, price, image_file_id FROM products WHERE shop_id = ? AND active = 1 ORDER BY sort, id'
  ).bind(shop.id).all();
  const { results: methods } = await db.prepare(
    'SELECT id, name, fee FROM delivery_methods WHERE shop_id = ? AND active = 1 ORDER BY sort, id'
  ).bind(shop.id).all();
  return { shop, products: results, methods };
}

export async function getShopById(db, id) {
  return db.prepare('SELECT * FROM shops WHERE id = ?').bind(id).first();
}

export async function publicShops(db, limit) {
  const { results } = await db.prepare(
    `SELECT s.slug, s.name, s.tagline, s.created_at,
            (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.active = 1) AS items_count
     FROM shops s
     WHERE s.listed = 1
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT ?`
  ).bind(limit || 60).all();
  return results.filter(r => r.items_count > 0);
}

// ---------- the merchant's private orders link ----------
// Orders carry the customer's name, phone and address, so the orders page is opened
// with a private link that only the shop owner has: 32 random bytes, base64url, in the
// path. Anyone with the link can read the orders, so it is treated as a password: the
// bot shows it to the owner only, and /newlink replaces it.
export function newOrdersToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function ordersPageLink(db, shop, base) {
  let token = shop.orders_token;
  if (!token) {
    token = newOrdersToken();
    await db.prepare('UPDATE shops SET orders_token = ? WHERE id = ?').bind(token, shop.id).run();
  }
  return base + '/o/' + token;
}

export async function shopByOrdersToken(db, token) {
  if (!token || token.length < 20) return null;
  return db.prepare('SELECT id, slug, name, currency, theme FROM shops WHERE orders_token = ?').bind(token).first();
}

export async function ordersFor(db, shopId, limit) {
  const { results } = await db.prepare(
    "SELECT code, customer_name, phone, address, note, items_json, total, status, created_at FROM orders WHERE shop_id = ? AND datetime(created_at) >= datetime('now', '-7 days') ORDER BY id DESC LIMIT ?"
  ).bind(shopId, limit || 50).all();
  return results;
}

// Every retained order of one shop (last 7 days), for the page and the CSV export.
export async function allOrdersFor(db, shopId) {
  const { results } = await db.prepare(
    "SELECT code, customer_name, phone, address, note, items_json, total, status, created_at FROM orders WHERE shop_id = ? AND datetime(created_at) >= datetime('now', '-7 days') ORDER BY id DESC"
  ).bind(shopId).all();
  return results;
}
