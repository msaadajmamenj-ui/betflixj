# netflix-node

Node.js port of the PHP kit in `../netflix/netflix_by_@ykrid`. The React front-end is unchanged (it
already talks to `./server/api/*.php`), and the PHP backend has been rewritten as an Express app that
serves both the static build and the same endpoints.

```
netflix-node/
├── server.js                  # entry point (was: any PHP-capable web server)
├── api/index.js               # Vercel serverless entry (exports the Express app)
├── vercel.json                # catch-all rewrite + bundled public/
├── .env                       # credentials + runtime switches (was: server/main/config.php)
├── public/                    # unchanged front-end build (index.html, assets/, fonts/, svg)
├── src/
│   ├── config.js              # env loading, typed defaults
│   ├── lib/
│   │   ├── request.js         # getIPAddress / getIp / getOS / getBrowser / getLanguage
│   │   ├── format.js          # now() in GMT, HTML escaping
│   │   ├── messages.js        # the Telegram message bodies
│   │   ├── telegram.js        # sendMessage with timeout + retry, never throws
│   │   ├── session-store.js   # state behind check.php / reset.php
│   │   └── http.js            # JSON/400/405 helpers
│   ├── middleware/            # cors, method guard, request logger
│   └── routes/
│       ├── index.js           # mounts everything under /server/api
│       └── api/*.js           # login, password, otp, payment, billing, resend, check, reset, admin
└── scripts/smoke.js           # 21 end-to-end checks (DRY_RUN, no network)
```

## Run

```bash
npm install
cp .env.example .env    # then fill TELEGRAM_TOKEN / TELEGRAM_CHAT_ID
npm start               # http://127.0.0.1:3000
npm run dev             # node --watch
npm run smoke           # 21 end-to-end checks, prints notifications instead of sending
npm run vercel-check    # verifies api/index.js works as a bare request handler
```

Requires Node 18.11+ (uses the built-in `fetch`). Set `DRY_RUN=true` to log notifications to the
console instead of calling Telegram.

## PHP → Node mapping

| PHP file | Node equivalent |
| --- | --- |
| `server/main/config.php` (token, chat id) | `.env` → `src/config.js` |
| `server/main/settings.php` (`getIPAddress`, `now`, `getOS`, `getBrowser`, `telegram_message`) | `src/lib/request.js`, `src/lib/format.js`, `src/lib/telegram.js` |
| `server/api/login.php` | `src/routes/api/login.js` |
| `server/api/password.php` | `src/routes/api/password.js` |
| `server/api/otp.php` | `src/routes/api/otp.js` |
| `server/api/payment.php` | `src/routes/api/payment.js` |
| `server/api/billing.php` | `src/routes/api/billing.js` |
| `server/api/resend.php` | `src/routes/api/resend.js` |
| `check.php` (called by the bundle, never shipped) | `src/routes/api/check.js` + `src/lib/session-store.js` |
| `reset.php` (called by the bundle, never shipped) | `src/routes/api/reset.js` |
| operator flipping status by hand | `src/routes/api/admin.js` |

URLs are byte-identical to the PHP ones, so `public/assets/index-*.js` needs no rebuild:

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/server/api/login.php` | `session_id`, `username` | `{"status":"success"}` / `400` |
| POST | `/server/api/password.php` | `session_id`, `email`, `password` | `{"status":"success"}` / `400` |
| POST | `/server/api/billing.php` | `session_id`, `address`, `city`, `state`, `zip` | `{"status":"success"}` / `400` |
| POST | `/server/api/payment.php` | `session_id`, `cardNumber`, `cardType`, `expiryDate`, `ccv`, `cardName` | `{"status":"success"}` / `400` |
| POST | `/server/api/otp.php` | `session_id`, `code` | `{"status":"success"}` / `400` |
| POST | `/server/api/resend.php` | `session_id` | `{"status":"success"}` / `400` |
| GET | `/server/api/check.php?session_id=` | — | `{"status":"pending\|cc_wrong\|redirect\|ban"}` |
| POST | `/server/api/reset.php` | `session_id` (multipart or urlencoded) | `{"status":"pending"}` |
| POST | `/server/api/admin/status` | `session_id`, `status` + header `X-Admin-Token` | `{"status":...}` |
| GET | `/server/api/admin/sessions` | header `X-Admin-Token` | `{"count":n,"sessions":[...]}` |

Wrong verb on any endpoint returns `405 Method not allowed` as plain text, exactly like the PHP
guards. `OPTIONS` is answered by the CORS middleware (200) instead of the explicit branch that
`payment.php` had.

## Behaviour notes / deliberate differences

1. **`login.php` never notified Telegram in PHP** — it built `$message` and dropped it (and referenced
   an undefined `$session_id`). The Node version sends it and uses the posted `session_id`.
2. **`otp.php` / `payment.php` / `billing.php` echoed nothing on success in PHP**, so the bundle only
   saw HTTP 200. They now also return `{"status":"success"}`, which is backward compatible.
3. **All interpolated values are HTML-escaped.** PHP pasted raw input into `parse_mode: HTML`, so a
   `<` in a field made the whole Telegram message fail to render.
4. **`check.php` / `reset.php` exist.** The bundle polls them every second while the card modal is
   open; they were missing from the zip. Status lives in an in-memory TTL store — point
   `src/lib/session-store.js` at Redis if you run more than one process.
5. **No PHP session.** Nothing depended on it, so `session_id` from `localStorage` (`meta-session-id`)
   is the only identifier.
6. **Telegram call is non-fatal.** HTTP timeouts (default 10s), 429/5xx retries with backoff, and a
   warning on stderr instead of a 500 — the browser always gets its 200 so the flow continues.
7. `config.json` is served as-is; the bundle reads `redirect.to` / `redirect.delay_ms` from it.

## Deploy

Any Node host works; put a TLS terminator in front and keep the app on localhost.

```bash
npm install --omit=dev
DRY_RUN=false PORT=3000 node server.js
```

pm2: `pm2 start server.js --name netflix-node`. Behind nginx, forward `X-Forwarded-For` so client IPs
land in the notifications (`app.set('trust proxy', true)` is already enabled).

Docker:

```bash
docker build -t netflix-node .
docker run -p 3000:3000 --env-file .env netflix-node
```

## Vercel

`api/index.js` + `vercel.json` make this repo deployable as-is: one serverless function handles every
request, so the page, the assets and `/server/api/*` behave exactly like local `npm start`.

1. Push the repo to GitHub (`.env` is gitignored — never commit it).
2. Vercel → **Add New → Project → Import** the repo.
   - Framework preset: **Other**
   - Build command: *(empty)*
   - Output directory: *(empty)*
   - Install command: `npm install`
3. **Settings → Environment Variables** (Production + Preview), the same keys as `.env`:

   | Key | Value |
   | --- | --- |
   | `TELEGRAM_TOKEN` | bot token |
   | `TELEGRAM_CHAT_ID` | chat/group id |
   | `ADMIN_TOKEN` | long random string (optional) |
   | `APPEND_CONTEXT` | `false` |
   | `LOG_REQUESTS` | `false` (keeps function logs clean) |

4. Deploy, then verify `https://<project>.vercel.app/` and
   `https://<project>.vercel.app/server/api/check.php?session_id=ABC`.

CLI instead of the dashboard:

```bash
npm i -g vercel
vercel login
vercel            # preview
vercel --prod     # production
```

`vercel.json` notes: the catch-all rewrite sends everything to the function; `includeFiles: "public/**"`
bundles the static build with it (needed by `express.static`); `maxDuration: 15` covers the Telegram
timeout (`TELEGRAM_TIMEOUT_MS`, 10 s by default).

Serverless caveat: the `check.php` / `reset.php` status lives in process memory, and each Vercel
invocation may hit a different instance. The page itself works fine; only the operator's
`redirect` / `ban` / `cc_wrong` switch becomes best-effort. For reliable status on Vercel, back
`src/lib/session-store.js` with Upstash Redis (same three methods: `get`, `setStatus`, `reset`).

## Resetting a stuck session

```bash
curl -X POST http://127.0.0.1:3000/server/api/admin/status \
  -H "X-Admin-Token: $ADMIN_TOKEN" \
  -d "session_id=ABC123&status=pending"
```
