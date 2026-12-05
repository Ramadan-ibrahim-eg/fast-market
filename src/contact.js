import { tg } from './telegram.js';
import { cleanText } from './sanitize.js';

const JSONH = { 'content-type': 'application/json; charset=utf-8' };
function out(obj, status) { return new Response(JSON.stringify(obj), { status: status || 200, headers: JSONH }); }

// Server-side Turnstile check. Fails closed: no secret or no valid answer means nothing is sent.
async function turnstileOk(env, token, ip) {
  if (!env.TURNSTILE_SECRET || !token) return false;
  try {
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', token);
    if (ip) form.append('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const j = await r.json();
    return !!(j && j.success === true);
  } catch (e) { return false; }
}

export async function handleContact(env, request) {
  const origin = new URL(request.url).origin;
  const o = request.headers.get('origin');
  if (o && o !== origin) return out({ error: 'forbidden' }, 403);
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return out({ error: 'bad_request' }, 400);
  const len = Number(request.headers.get('content-length') || 0);
  if (len > 4096) return out({ error: 'too_long' }, 413);
  let raw;
  try { raw = await request.text(); } catch (e) { return out({ error: 'bad_request' }, 400); }
  if (raw.length > 4096) return out({ error: 'too_long' }, 413);
  let b;
  try { b = JSON.parse(raw); } catch (e) { return out({ error: 'bad_request' }, 400); }
  if (!b || typeof b !== 'object') return out({ error: 'bad_request' }, 400);

  const name = cleanText(typeof b.name === 'string' ? b.name : '', 60);
  const reply = cleanText(typeof b.reply === 'string' ? b.reply : '', 80);
  // Keep line breaks in the message body, strip everything else unsafe.
  const msg = (typeof b.message === 'string' ? b.message : '').replace(/\r/g, '').split('\n').map(l => cleanText(l)).filter((l, i, a) => l || (i && a[i - 1])).join('\n').trim();
  const msgCut = [...msg].slice(0, 1000).join('');
  if (!name || msgCut.length < 5 || [...msg].length > 1000) return out({ error: 'invalid' }, 400);

  const token = typeof b.token === 'string' ? b.token.slice(0, 2048) : '';
  if (!(await turnstileOk(env, token, request.headers.get('cf-connecting-ip')))) return out({ error: 'captcha' }, 400);

  const admin = env.OWNER_TG_ID ? String(env.OWNER_TG_ID) : null;
  if (!admin) return out({ error: 'unavailable' }, 503);
  let ok = false;
  try {
    const r = await tg(env, 'sendMessage', { chat_id: admin, text: '📩 رسالة جديدة من صفحة التواصل في فاست ماركت\n\nالاسم: ' + name + '\nوسيلة الرد: ' + (reply || 'لم يذكرها') + '\n\n' + msgCut });
    ok = !!(r && r.ok);
  } catch (e) { ok = false; }
  return ok ? out({ ok: true }) : out({ error: 'send_failed' }, 502);
}
