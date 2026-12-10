# checko.al – Next.js 16 · MySQL · Sequelize e-commerce (cash on delivery)

Production-oriented full-stack store: customers browse and buy (cash on delivery), an admin runs everything from a dashboard.
Languages: Albanian (default), English, Italian. Prices display in Albanian lek (ALL). Installable as a PWA. Tailwind UI themed with the checko.al palette (60% #EAF4FB, 30% #0B4A6F, 10% #FF6B5A): change it in one place, `src/app/globals.css`.

## 1. Quick start

```bash
# prerequisites: Node >= 20.9 (22 LTS recommended), MySQL >= 8.0.16
npm install
cp .env.example .env.local        # fill it in (see section 5)
mysql -u root -p -e "CREATE DATABASE shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
npm run db:migrate                # creates all tables (db/migrations/001_init.sql)
npm run db:seed                   # mock catalog + first admin (ADMIN_EMAIL / ADMIN_PASSWORD from .env.local)
npm run dev                       # http://localhost:3000
```

For remote development through a Cloudflare Quick Tunnel, `next.config.ts` allows its `*.trycloudflare.com` hostnames so Next.js can load dev assets and connect HMR. If you use a named tunnel or another host, add that hostname to `allowedDevOrigins` and restart the dev server. Use `npm run build && npm start` for production rather than exposing the development server.

Create `SESSION_SECRET` with `openssl rand -base64 48`. SMTP is optional for password resets and automated notifications.
Contact-form messages are saved directly for admins without email verification or SMTP; admins can reply from the email
link in Admin → Messages.

## 2. Folder structure

```
db/migrations/                    authoritative schema and incremental migrations (FKs, CHECK constraints, indexes)
docs/database-diagram.png       ER diagram (+ .svg, .dot, gen_diagram.py to regenerate)
messages/{en,sq,it}.json        all customer-facing texts
scripts/                        migrate.mjs, seed.mjs, generate-qr.mjs, build-messages.py, check-messages.py
public/                         sw.js (PWA), offline.html, icons/, placeholder.svg
src/proxy.ts                    Next 16 proxy: CSRF origin check, admin gate, language routing
src/i18n/                       next-intl routing / navigation / request config
src/lib/
  env.ts                        zod-validated environment
  db/                           Sequelize connection + models
  auth/                         token (signed cookie), session (DB-backed), password (Argon2id), dal (require* guards)
  security/                     rate-limit (MySQL based), origin (CSRF)
  validation/schemas.ts         every zod schema
  services/                     catalog, orders (checkout/cancel/status), inventory, admin queries
  email/                        SMTP mailer + multilingual templates
  cloudinary.ts                 signed uploads, URL allow-listing, cleanup
src/actions/                    Server Actions: auth, profile, orders, reviews, cart, admin
src/components/                 UI (providers, header, forms, cart, checkout, admin/*)
src/app/[locale]/               pages: home, products, category/[id-slug], product/[id-slug], cart, checkout,
                                orders, profile, login, register, forgot/reset-password, reviews, admin/*
src/app/{sitemap,robots,manifest}.ts, api/health, api/admin/cloudinary-upload
```

## 3. How your requirements are implemented

| Requirement | Where / how |
|---|---|
| Never trust price/total from the browser | The cart (localStorage) stores **only product ids + quantities**. `placeOrder()` reads price, availability and stock from MySQL inside one transaction. |
| Stock never negative + alert | Rows locked `FOR UPDATE` (ordered, no deadlocks); short stock → nothing is written and the customer sees which product has how many left; DB `CHECK (quantity >= 0)` as last defence; low-stock banner on the admin dashboard and optional email alerts. |
| Real-time stock/status | Every page reads MySQL on request. Customer order pages and admin lists auto-refresh (15–30 s) while the tab is visible. |
| Order statuses | `pending → confirmed → delivered`, or `cancelled` (stock returns automatically). Customers request cancellation while pending; admins approve or deny from Admin → **Cancellation requests**. Approval cancels the order and restores stock. Delivered/cancelled orders are final; admins can overwrite them only from the order three-dot menu. Reopening a cancelled order reserves stock again, and setting an order to delivered marks payment collected. |
| Auth | Own implementation (small, auditable): Argon2id hashes, opaque session id stored hashed in MySQL (`sessions`), cookie = signed JWT containing only that id. Role is **always** re-read from MySQL. Sessions are revoked on password change/reset, role change, account disable. Cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` prefix in production. |
| `proxy.ts` + server-side authorization | `proxy.ts` blocks `/admin/**` without a valid admin cookie (layer 1). Then `admin/layout.tsx`, every admin page (`requireAdmin()`) and **every admin Server Action** (`guard()`) check the database again. Non-admins get a 404. |
| CSRF | Server Actions: Next.js Origin/Host check + `SameSite=Lax`. `/api` mutations: Origin check in `proxy.ts` and in the route handler. |
| Rate limiting | `src/lib/security/rate-limit.ts` (shared across instances, stored in MySQL): login (IP + email), register, forgot/reset password, checkout, reviews, cart lookups, image uploads. |
| SQL injection | Sequelize bound parameters everywhere; raw SQL only with named/positional replacements; `ORDER BY` from a whitelist; `LIKE` input escaped. |
| Headers | CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP in `next.config.ts`. |
| Validation | zod on every action; messages are translation codes. Passwords: 10–128 chars, letter + number. |
| Password reset / email | SMTP-powered password reset, low-stock alerts and cancellation-request updates. Registration and contact submissions require no email verification, and checkout does not send an order confirmation. Payment receipts are not automated; admins can download order invoices as PDFs. Password reset tokens are single-use and expire after one hour; all sessions are revoked after a reset. |
| Guest checkout | The cart remains in `localStorage`; checkout offers login/registration or guest purchase. Every order requires a valid contact email, saved with the order; the admin customer and order lists distinguish registered users from guests. |
| Profile auto-fill | Checkout saves name/phone/address/city as the default address (checkbox, on by default); notes are never saved. |
| 3 languages | next-intl, URLs `/en/…`, `/sq/…`, `/it/…`; first visit to `/` defaults to Albanian, and the header language dropdown remembers the visitor's selection. Products/categories have per-language title/info/slug (English fallback). **The numeric product id never changes**: `/en/product/12-jack-daniels-70cl` ↔ `/sq/product/12-jack-daniels-70cl`; wrong slug → 301 to the canonical one. |
| SEO | Unique `<title>`/meta description per product and language, canonical + hreflang, `sitemap.xml` (all locales, with alternates), `robots.txt`, Schema.org `Product` + `BreadcrumbList` (+ `WebSite` search action), OpenGraph. Private pages are `noindex`. |
| Reviews | One optional review per user (editable); admin sidebar → **Reviews** shows author, email, rating, comment, delete. |
| Loading bar / skeletons / 404 / error boundaries / toasts | `ProgressBar` (with %), `loading.tsx` + `Skeletons`, `not-found.tsx`, `error.tsx`, `global-error.tsx`, `ToastProvider` (add-to-cart shows quantity + link; order placed banner + toast). |
| PWA | `app/manifest.ts`, icons, `public/sw.js` (offline page only, never caches private data), "Install app" button in the footer (Chrome/Edge/Android prompt; iOS shows the Share → Add to Home Screen hint). |
| QR code | Admin → **QR code** (PNG/SVG download) or `npm run qr -- https://your-domain.com` → `public/qr-code.png`. |

## 4. Admin workflow

1. Log in with the seeded admin → **Admin** link in the header.
2. **Categories** → create (English name required; Albanian/Italian optional). **Brands** → create.
3. **Products → Add product**: image (optimized in the browser, then uploaded via an authenticated server route to Cloudinary), title, info, brand, category, price, quantity, weekly-deal checkbox (unchecked by default).
4. Stock changes afterwards: **Inventory** (add/remove with a reason; every change is stored in `inventory_movements`).
5. **Orders**: filter by status/date/customer, open an order, move it through the statuses or cancel it. The actions menu lets admins view, archive/restore, and download a PDF invoice; archived orders remain available in the archived-orders filter.

## 5. Environment variables

See `.env.example`. Required: `NEXT_PUBLIC_SITE_URL`, `DB_*`, `SESSION_SECRET`. To enable automated email, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, and the SMTP credentials required by your provider (`SMTP_USER`, `SMTP_PASSWORD`). Set `EMAIL_FROM` to a sender address authorized by that provider. Contact-form submissions do not require SMTP; they are saved for admins in the dashboard. Use `SMTP_SECURE=true` for implicit TLS (commonly port 465); use `SMTP_SECURE=false` for STARTTLS (commonly port 587). Keep credentials in the deployment's environment variables, never in source control. Optional: Cloudinary (`CLOUDINARY_*`), `TRUST_PROXY`, `NEXT_PUBLIC_CURRENCY`, `NEXT_PUBLIC_SITE_NAME`.
Cloudinary setup: create a free account, copy cloud name / API key / API secret. Images are uploaded to the `shop/products` folder.
Only URLs inside your own Cloudinary account/folder are accepted by the server.

## 6. Production checklist

- Serve over **HTTPS only** (cookies are `Secure`; `__Host-` cookies require it).
- Behind a reverse proxy/CDN set `TRUST_PROXY=true` and make sure it overwrites `x-real-ip`/`x-forwarded-for`. Otherwise per-IP limits are relaxed and only per-account limits protect you.
- Use a dedicated MySQL user with only `SELECT, INSERT, UPDATE, DELETE` on this schema for the app; run migrations with a stronger user.
- `npm run build && npm start` (or any Node host). `GET /api/health` is available for monitors.
- Back up MySQL; rotate `SESSION_SECRET` only when you accept logging everyone out.
- Update `NEXT_PUBLIC_SITE_URL` to the real domain **before** building (sitemap, canonical URLs and QR code use it).

## 7. Hardening further (next steps, not included)

- Nonce-based CSP without `'unsafe-inline'` for scripts (needs per-request nonce in `proxy.ts`, see Next.js CSP guide).
- Email verification at registration, 2FA for admins, audit log table, Redis/edge rate limiting at very high traffic.
- Admin screens are English-only on purpose (staff-facing); move strings into `messages/` if you need them translated.
- Texts: `messages/*.json` are generated from `scripts/build-messages.py` (keeps the 3 languages in sync). You can edit the JSON directly instead and delete the script; `python3 scripts/check-messages.py` verifies that every key used in the code exists.


## 8. Storefront (home page, products page, footer)

| What | File |
|---|---|
| Colours / theme (edit here to restyle everything) | `src/app/globals.css` (`@theme` block) |
| Navbar (logo, links, search, language, cart, account, mobile menu) | `src/components/SiteHeader.tsx` |
| Default logo (replace with your own) | `src/components/Logo.tsx` |
| Home page: hero, brands carousel, weekly deals, "what we offer" | `src/app/[locale]/page.tsx` |
| Hero (CTA buttons go to `/products`) | `src/components/Hero.tsx` |
| Brands carousel (only brands that have visible products) | `src/components/BrandsCarousel.tsx` |
| Weekly deals = products with the **Weekly deal** checkbox ticked in the admin product form | `listProducts({ weeklyDeal: true })` in the home page |
| "What we offer" (3 icons + texts) | `src/components/Features.tsx`, texts in `messages/*.json` (`home.offer1Title` …) |
| Footer with contact form | `src/components/Footer.tsx`, `ContactForm.tsx`, `src/actions/contact.ts` |
| Contact messages | saved directly in MySQL (`contact_messages`, migration 002) and shown in Admin → **Messages**, where admins can reply using the customer's email link |
| Products page: search on top, sidebar filters (categories, brands, deals, in stock), sort | `src/components/ProductListing.tsx` (used by `/products` and `/category/…`) |

After pulling this update run `npm run db:migrate` once (applies pending schema changes, including guest-order email snapshots and nullable order accounts).
