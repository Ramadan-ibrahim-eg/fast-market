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
  return { shop, products: results };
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
