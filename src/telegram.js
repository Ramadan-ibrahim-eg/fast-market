// Telegram Bot API helper. One place for the base URL so every message and link
// points at the same address.
export async function tg(env, method, params) {
  const res = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/' + method, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params)
  });
  return res.json();
}

export function siteBase(env) {
  return String(env.SITE_BASE || 'https://www.fast-market.workers.dev').replace(/\/+$/, '');
}

export function shopUrl(env, slug) {
  return siteBase(env) + '/s/' + slug;
}
