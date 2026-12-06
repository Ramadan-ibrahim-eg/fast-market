# Fast Market

QR menus and a small store for shops in Egypt, run from a Telegram bot.

A shop owner creates his shop in the bot, adds products with a photo and a price, and gets a link and a QR code. A customer opens the link or scans the QR, adds what he wants to a cart, writes his name, phone and address, passes a captcha, and the order arrives on the shop owner's Telegram with the customer's details. No dashboard, no passwords, no app to install.

Live: <https://fast-market.divct.workers.dev> — demo shop: <https://fast-market.divct.workers.dev/s/demo-store>

## Stack

- Cloudflare Workers, ES modules, no bundler and no build step. The source files are what runs.
- Cloudflare D1 (SQLite) for shops, products and orders.
- Telegram Bot API for everything a shop owner does.
- Cloudflare Turnstile for the captcha on the order form.
- Product photos stay in Telegram: the database keeps a Telegram `file_id`, never an uploaded image.

Free tier only. Nothing here needs a paid plan.

## How a shop owner uses it

1. `/start` — agree to the terms once.
2. `/newshop` — shop name, then the link slug (`/s/your-slug`).
3. `/add` — product name, price, optional photo.
4. `/link` — the shop link and a QR code to print or share.
5. Orders arrive in the chat with the customer's name, phone, address and the lines of the order, plus two buttons: delivered or cancelled.

Bot commands:

| Command | Who | What it does |
| --- | --- | --- |
| `/start`, `/help` | everyone | Welcome screen and the command list |
| `/newshop` | shop owner | Create the shop |
| `/add` | shop owner | Add a product |
| `/products` | shop owner | List, edit, hide or delete products |
| `/settings` | shop owner | Shop name, description, logo, WhatsApp number |
| `/link`, `/qr` | shop owner | Shop link and QR code |
| `/orders` | shop owner | Latest orders |
| `/cancel` | shop owner | Cancel whatever the bot is waiting for |
| `/list` | service owner | Every shop with counts |
| `/del slug` | service owner | Delete a shop, with confirmation |
| `/unlist slug` / `/relist slug` | service owner | Hide or show a shop in the public list |
| `/paid slug` / `/free slug` | service owner | Turn a shop's subscription on or off |
| `/about`, `/privacy`, `/terms`, `/contact` | everyone | Service pages |

A shop's page shows a small ad slot and a "created by Fast Market" line while the shop is on the free plan. Marking it paid removes both, and nothing on the page says why. Payment is collected by hand outside the product; there is no checkout or gateway here.

## How it is put together

| File | What it does |
| --- | --- |
| `src/worker.js` | Routes, security headers, edge cache, the demo page |
| `src/db.js` | Reads for the public pages |
| `src/shop.js` | The store page: product list and cart |
| `src/checkout.js` | The checkout page: customer details, captcha, order confirmation. Separate document, no ad code |
| `src/orders.js` | Order intake: prices recomputed from the database, captcha, Telegram delivery |
| `src/orderspage.js` | The merchant's orders page and CSV export, opened by a private link (`/o/<token>`), no script and no ad. Orders older than 7 days are deleted (on each order, on page open, and by a daily cron) |
| `src/bot.js` | The merchant bot: onboarding, products, orders, service-owner commands |
| `src/telegram.js` | Telegram API helper |
| `src/landing.js`, `src/pages.js` | Landing page and the service pages |
| `src/qrpage.js`, `src/qrcodejs.js` | QR page and a small QR encoder written for this project |
| `src/ads.js` | The optional Adsterra banner, two fixed sizes |
| `src/images.js`, `src/logo.js`, `src/og.js` | Image proxy for Telegram photos, logo, preview image |
| `src/sanitize.js`, `src/price.js` | Input cleaning, prices and currency |
| `schema.sql` | The D1 schema |

## Running your own

1. Create the database and apply the schema:

   ```sh
   npx wrangler d1 create fast-market
   npx wrangler d1 execute fast-market --remote --file schema.sql
   ```

2. Put the database id in `wrangler.toml`.

3. Create a bot with [@BotFather](https://t.me/BotFather) and keep its token.

4. Set the variables in `wrangler.toml`:

   | Variable | What it is |
   | --- | --- |
   | `SITE_BASE` | Public origin of the worker, no trailing slash |
   | `BOT_USERNAME` | Bot username, without the `@` |
   | `TURNSTILE_SITEKEY` | Turnstile sitekey (public). Empty means no captcha widget, so leave `TURNSTILE_SECRET` unset too |
   | `AD_MOBILE_KEY`, `AD_DESKTOP_KEY` | Ad unit keys (public). Leave empty for no ad slot at all |

5. Set the secrets, which are never written in the repository:

   ```sh
   npx wrangler secret put TELEGRAM_BOT_TOKEN     # bot token from BotFather
   npx wrangler secret put TELEGRAM_SECRET_TOKEN  # any long random string
   npx wrangler secret put TURNSTILE_SECRET       # Turnstile secret key
   npx wrangler secret put OWNER_TG_ID            # your Telegram user id, for the service-owner commands
   ```

   `OWNER_TG_ID` is the only account that can run `/list`, `/del`, `/unlist`, `/relist`, `/paid` and `/free`.

6. Deploy:

   ```sh
   npx wrangler deploy
   ```

7. Point Telegram at the worker, using the same secret you set above:

   ```sh
   curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -d "url=https://<your-worker>/telegram/webhook" \
     -d "secret_token=<TELEGRAM_SECRET_TOKEN>"
   ```

8. Open the bot and press Start once. Telegram does not let a bot message a chat that has never started it, so no order can reach a shop before its owner does this.

## Licence

MIT. See [LICENSE](LICENSE).
