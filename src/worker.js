// Fast Market worker: public store pages, the order endpoint, the merchant bot
// webhook, and the static pieces (logo, preview image, QR engine).
import { getShop, publicShops, shopByOrdersToken, allOrdersFor } from './db.js';
import logoDataUri from './logo.js';
import ogDataUri from './og.js';
import { handleUpdate } from './bot.js';
import { pageKnown, renderInfoPage } from './pages.js';
import { handleContact } from './contact.js';
import { handleOrder, handleCancelOrder, trimOldOrders, trimAllOrders } from './orders.js';
import { serveImage } from './images.js';
import { renderLanding, renderNotFound } from './landing.js';
import { renderShop } from './shop.js';
import { renderCheckout } from './checkout.js';
import { renderOrdersPage, renderOrdersCsv } from './orderspage.js';
import { renderQrPage } from './qrpage.js';
import qrJs from './qrcodejs.js';
import { siteBase } from './telegram.js';
import { flagsForPhones, dropExpiredFlags } from './flags.js';

// Sitekey and ad unit keys are configuration, not code: set them as worker variables
// (TURNSTILE_SITEKEY, AD_MOBILE_KEY, AD_DESKTOP_KEY). See README.
const HTML = { 'content-type': 'text/html; charset=utf-8' };

const SEC_BASE = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'strict-transport-security': 'max-age=31536000',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
};
const CSP_PAGE = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
// Shop pages also load the Adsterra banner (free shops only). The ad host is allowed
// here; frame-src https: because the ad iframe's own host can vary per creative.
// The checkout page loads Turnstile but never the ad network: its policy does not
// mention the ad host at all, so an ad script could not run there even by mistake.
const CSP_CHECKOUT = CSP_PAGE
  .replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com")
  .replace("connect-src 'self'", "connect-src 'self' https://challenges.cloudflare.com") + '; frame-src https://challenges.cloudflare.com';

// The merchant's orders page shows customer data and loads nothing at all: no script,
// no frame, no image from another host.
const CSP_ORDERS = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const CSP_TURNSTILE = CSP_PAGE
  .replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://bauval.org")
  .replace("connect-src 'self'", "connect-src 'self' https://challenges.cloudflare.com https://bauval.org") + '; frame-src https://challenges.cloudflare.com https:';

// The shop page also carries the Adsterra banner. The ad script can drop its creative
// straight into the page as an image, so the ad hosts are allowed for images here, on
// the shop page only. Every other page keeps img-src 'self' data:.
const CSP_SHOP = CSP_TURNSTILE.replace(
  "img-src 'self' data:",
  "img-src 'self' data: https://bauval.org https://www.highperformanceformat.com"
);

// Constant-time comparison for the webhook secret.
function sameSecret(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function withSecurityHeaders(res, path) {
  const h = new Headers(res.headers);
  for (const k in SEC_BASE) h.set(k, SEC_BASE[k]);
  const ct = h.get('content-type') || '';
  if (ct.startsWith('text/html')) {
    const isCheckout = /^\/s\/[a-z0-9-]+\/checkout\/?$/.test(path);
    const isOrders = /^\/o\/[A-Za-z0-9_-]+\/?$/.test(path);
    const needsTurnstile = path === '/contact' || path.startsWith('/s/') || path === '/demo';
    const isShopPage = /^\/s\/[a-z0-9-]+\/?$/.test(path);
    h.set('content-security-policy', isOrders ? CSP_ORDERS : (isCheckout ? CSP_CHECKOUT : (isShopPage ? CSP_SHOP : (needsTurnstile ? CSP_TURNSTILE : CSP_PAGE))));
    if (isOrders) {
      // Customer data: keep it out of caches, referrers and search engines.
      h.set('referrer-policy', 'no-referrer');
      h.set('cache-control', 'no-store');
      h.set('x-robots-tag', 'noindex, nofollow, noarchive');
    }
    h.set('x-frame-options', 'DENY');
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

// Short edge cache for public pages: absorbs floods and keeps edits visible within seconds.
async function cachedPage(ctx, url, ttl, produce) {
  const cache = caches.default;
  const key = new Request(url.origin + url.pathname + '?fm1', { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await produce();
  const copy = new Response(res.clone().body, res);
  copy.headers.set('cache-control', 'public, max-age=0, s-maxage=' + ttl);
  ctx.waitUntil(cache.put(key, copy));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    let res;
    try {
      res = await route(request, env, ctx);
    } catch (e) {
      res = new Response('internal error', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    return withSecurityHeaders(res, path);
  },
  // Daily: delete every order older than a week, for all shops, even quiet ones, and
  // drop the customer reports whose six months are over.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(trimAllOrders(env.DB));
    ctx.waitUntil(dropExpiredFlags(env.DB));
  }
};

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const base = siteBase(env);

  if (path === '/telegram/webhook' && request.method === 'POST') {
    if (!env.TELEGRAM_SECRET_TOKEN || !sameSecret(request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '', String(env.TELEGRAM_SECRET_TOKEN))) {
      return new Response('forbidden', { status: 403 });
    }
    let update;
    try { update = await request.json(); } catch (e) { return new Response('bad request', { status: 400 }); }
    ctx.waitUntil(handleUpdate(env, update));
    return new Response('ok');
  }

  if (path === '/api/order' && request.method === 'POST') {
    const r = await handleOrder(env, request);
    r.headers.set('x-robots-tag', 'noindex');
    r.headers.set('cache-control', 'no-store');
    return r;
  }

  if (path === '/api/order/cancel' && request.method === 'POST') {
    const r = await handleCancelOrder(env, request);
    r.headers.set('x-robots-tag', 'noindex');
    r.headers.set('cache-control', 'no-store');
    return r;
  }

  if (path === '/api/contact' && request.method === 'POST') {
    const r = await handleContact(env, request);
    r.headers.set('x-robots-tag', 'noindex');
    r.headers.set('cache-control', 'no-store');
    return r;
  }

  if (path === '/qr.js') {
    return new Response(qrJs, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
  }

  if (path === '/logo.png') {
    const bytes = Uint8Array.from(atob(logoDataUri.split(',')[1]), ch => ch.charCodeAt(0));
    return new Response(bytes, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
  }

  if (path === '/og.png') {
    const bytes = Uint8Array.from(atob(ogDataUri.split(',')[1]), ch => ch.charCodeAt(0));
    return new Response(bytes, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
  }

  const imgMatch = path.match(/^\/img\/(p|logo)\/(\d+)$/);
  if (imgMatch) return serveImage(env, ctx, request, imgMatch[1], Number(imgMatch[2]));

  if (path === '/robots.txt') {
    return new Response('User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /qr/\n\nSitemap: ' + base + '/sitemap.xml\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }

  if (path === '/sitemap.xml') {
    return cachedPage(ctx, url, 60, async () => {
      const shops = await publicShops(env.DB, 500);
      const urls = ['<url><loc>' + base + '/</loc></url>']
        .concat(['about', 'privacy', 'terms', 'contact'].map(x => '<url><loc>' + base + '/' + x + '</loc></url>'))
        .concat(shops.map(s => '<url><loc>' + base + '/s/' + s.slug + '</loc></url>'));
      return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.join('') + '</urlset>', { headers: { 'content-type': 'application/xml; charset=utf-8' } });
    });
  }

  if (path === '/' || path === '') {
    return cachedPage(ctx, url, 60, async () => {
      const shops = await publicShops(env.DB, 60);
      return new Response(renderLanding(url.origin, shops, env.BOT_USERNAME || 'fest_marketbot'), { headers: HTML });
    });
  }

  if (path === '/demo') {
    return new Response(renderShop(demoShop(), url.origin, { demo: true }), { headers: { ...HTML, 'x-robots-tag': 'noindex' } });
  }

  if (pageKnown(path)) {
    return cachedPage(ctx, url, 60, async () => new Response(renderInfoPage(path, url.origin, env.TURNSTILE_SITEKEY || ''), { headers: HTML }));
  }

  const qrMatch = path.match(/^\/qr\/([a-z0-9-]+)\/?$/);
  if (qrMatch) {
    const shop = await getShop(env.DB, qrMatch[1]);
    if (!shop) return new Response(renderNotFound(url.origin), { status: 404, headers: HTML });
    return new Response(renderQrPage(shop.shop, base + '/s/' + shop.shop.slug), { headers: { ...HTML, 'x-robots-tag': 'noindex' } });
  }

  // The orders as a CSV file: same private token, same 404 for a wrong or replaced one.
  const csvMatch = path.match(/^\/o\/([A-Za-z0-9_-]{20,64})\/orders\.csv$/);
  if (csvMatch) {
    const shop = await shopByOrdersToken(env.DB, csvMatch[1]);
    if (!shop) return new Response(renderNotFound(url.origin), { status: 404, headers: HTML });
    await trimOldOrders(env.DB, shop.id);
    const csv = renderOrdersCsv(shop, await allOrdersFor(env.DB, shop.id));
    const name = 'orders-' + shop.slug + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    return new Response(csv, { headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="' + name + '"',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow, noarchive',
      'referrer-policy': 'no-referrer'
    } });
  }

  // The merchant's orders page: private link, never cached.
  const oMatch = path.match(/^\/o\/([A-Za-z0-9_-]{20,64})\/?$/);
  if (oMatch) {
    const shop = await shopByOrdersToken(env.DB, oMatch[1]);
    if (!shop) return new Response(renderNotFound(url.origin), { status: 404, headers: HTML });
    await trimOldOrders(env.DB, shop.id);
    const orders = await allOrdersFor(env.DB, shop.id);
    const flags = await flagsForPhones(env.DB, orders.map(o => o.phone));
    return new Response(renderOrdersPage(shop, orders, { downloadHref: '/o/' + oMatch[1] + '/orders.csv', flags }), { headers: HTML });
  }

  const coMatch = path.match(/^\/s\/([a-z0-9-]+)\/checkout\/?$/);
  if (coMatch) {
    const data = await getShop(env.DB, coMatch[1]);
    if (!data || !data.products.length) return new Response(renderNotFound(url.origin), { status: 404, headers: HTML });
    return new Response(renderCheckout(data, url.origin, { sitekey: env.TURNSTILE_SITEKEY || '' }), { headers: HTML });
  }

  const shopMatch = path.match(/^\/s\/([a-z0-9-]+)\/?$/);
  if (shopMatch) {
    return cachedPage(ctx, url, 10, async () => {
      const data = await getShop(env.DB, shopMatch[1]);
      if (!data || !data.products.length) return new Response(renderNotFound(url.origin), { status: 404, headers: HTML });
      return new Response(renderShop(data, url.origin, {
        sitekey: env.TURNSTILE_SITEKEY || '',
        adMobile: env.AD_MOBILE_KEY || '',
        adDesktop: env.AD_DESKTOP_KEY || ''
      }), { headers: HTML });
    });
  }

  return new Response(renderNotFound(url.origin), { status: 404, headers: HTML });
}

// Sample store for /demo: no database rows, no orders sent anywhere.
function demoShop() {
  return {
    shop: { id: 0, slug: 'demo', name: 'بقالة النور', tagline: 'خضروات وفواكه طازجة يوميا · توصيل داخل المدينة', currency: 'ج.م', logo_file_id: null },
    products: [
      { id: 1, name: 'طماطم (كيلو)', price: 25, image_file_id: null, emoji: '🍅' },
      { id: 2, name: 'خيار (كيلو)', price: 20, image_file_id: null, emoji: '🥒' },
      { id: 3, name: 'بطاطس (كيلو)', price: 18, image_file_id: null, emoji: '🥔' },
      { id: 4, name: 'زيت عباد الشمس (1 لتر)', price: 95, image_file_id: null, emoji: '🫒' },
      { id: 5, name: 'أرز مصري (كيلو)', price: 38, image_file_id: null, emoji: '🍚' },
      { id: 6, name: 'بيض (طبق 30)', price: 165, image_file_id: null, emoji: '🥚' },
      { id: 7, name: 'لبن (1 لتر)', price: 42, image_file_id: null, emoji: '🥛' },
      { id: 8, name: 'جبنة بيضاء (نصف كيلو)', price: 75, image_file_id: null, emoji: '🧀' }
    ]
  };
}
