// Product and shop images live in Telegram. D1 keeps only the file_id; the worker
// resolves it and proxies the bytes with a short cache.
export async function serveImage(env, ctx, request, kind, id) {
  let row = null;
  if (kind === 'p') {
    row = await env.DB.prepare(
      'SELECT p.image_file_id AS f, s.listed AS l FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ? AND p.active = 1'
    ).bind(id).first();
  } else {
    row = await env.DB.prepare('SELECT logo_file_id AS f, listed AS l FROM shops WHERE id = ?').bind(id).first();
  }
  if (!row || !row.f || !row.l) return new Response('not found', { status: 404 });

  const origin = new URL(request.url).origin;
  const cache = caches.default;
  // The cache key carries the current file_id, so a replaced or removed image is
  // never served from an old entry.
  const cacheKey = new Request(origin + '/img/' + kind + '/' + id + '?f=' + encodeURIComponent(row.f.slice(-24)), { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const fr = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/getFile?file_id=' + encodeURIComponent(row.f));
  const fj = await fr.json();
  if (!fj.ok || !fj.result || !fj.result.file_path) {
    if (fr.status === 400) ctx.waitUntil(clearBrokenFileId(env, kind, id));
    return new Response('not found', { status: 404 });
  }
  const up = await fetch('https://api.telegram.org/file/bot' + env.TELEGRAM_BOT_TOKEN + '/' + fj.result.file_path);
  if (!up.ok || !up.body) return new Response('not found', { status: 404 });

  const type = (up.headers.get('content-type') || '').toLowerCase();
  const res = new Response(up.body, {
    headers: {
      'content-type': ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(type) ? type : 'image/jpeg',
      'cache-control': 'public, max-age=3600'
    }
  });
  ctx.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}

// Telegram says this file_id is permanently invalid: forget it so the shop stops
// asking for a broken image (the merchant just re-sends the photo).
async function clearBrokenFileId(env, kind, id) {
  if (kind === 'p') {
    await env.DB.prepare('UPDATE products SET image_file_id = NULL WHERE id = ?').bind(id).run();
  } else {
    await env.DB.prepare('UPDATE shops SET logo_file_id = NULL WHERE id = ?').bind(id).run();
  }
}

// Uploads a photo to the merchant's own chat and returns the file_id to store.
export async function sendPhotoToChat(env, chatId, bytes, caption) {
  const fd = new FormData();
  fd.append('chat_id', String(chatId));
  fd.append('photo', new Blob([bytes], { type: 'image/jpeg' }), 'photo.jpg');
  if (caption) fd.append('caption', caption);
  const r = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/sendPhoto', { method: 'POST', body: fd });
  const j = await r.json();
  if (!j.ok || !j.result || !j.result.photo || !j.result.photo.length) return null;
  const sizes = j.result.photo;
  return sizes[sizes.length - 1].file_id;
}
