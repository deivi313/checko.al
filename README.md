# checko.al

**A modern, multilingual e-commerce platform for drinks and supplies.**

checko.al is a production-oriented storefront and operations system built for cash-on-delivery retail. It gives customers a fast, localized shopping experience and gives store staff a complete back office for catalog, inventory, orders, customers, reviews, and support.

> Albanian is the default language. English and Italian are fully supported.

---

## Platform overview

### Customer experience

- Localized storefront in **Albanian, English, and Italian**
- Browse and filter products by category, brand, availability, or weekly deal
- Product search and sort controls
- Persistent shopping cart
- Registered-user and guest checkout
- Cash-on-delivery orders
- Order history and order status tracking
- Editable product reviews
- Account profile and saved delivery details
- Password reset through email
- Contact form and FAQ
- Installable Progressive Web App experience

### Store operations

- Role-protected administration dashboard
- Category and brand management
- Product publishing and editing
- Cloudinary image uploads
- Inventory quantities and low-stock thresholds
- Audited inventory movements
- Order status management
- Customer and guest order records
- Cancellation request approval workflow
- Order archiving and restoration
- PDF invoice downloads
- Customer account management
- Review moderation
- Support-message inbox
- QR code generation for store and campaign links

---

## Technology

| Area | Technology |
|---|---|
| Framework | Next.js 16, React 19 |
| Language | TypeScript |
| Database | MySQL 8+, Sequelize |
| Internationalization | next-intl |
| Styling | Tailwind CSS 4 |
| Authentication | Custom Argon2id password hashing and database-backed sessions |
| Validation | Zod |
| Email | Nodemailer / SMTP |
| Media | Cloudinary |
| PDF | pdf-lib |
| PWA | Web App Manifest and service worker |

---

## Order workflow

```text
Pending -> Confirmed -> Delivered
                 |
                 -> Cancelled
```

Customers can request cancellation while an order is pending. Administrators review, approve, or deny the request. Approving a cancellation restores the reserved stock and records the inventory movement.

Delivered and cancelled orders are considered final in normal workflows. Administrators can still make controlled corrections from the order actions menu.

All order totals are calculated from the database at checkout. The browser cart contains only product identifiers and quantities; prices, inventory, and availability are never accepted from the client.

---

## Commerce and data integrity

- Product and order prices are stored as integer cents
- Checkout runs inside a database transaction
- Inventory rows are locked during purchase processing
- Database constraints prevent negative stock
- Inventory changes are recorded with reason and actor
- One editable review is allowed per registered user
- Guest orders retain a customer email snapshot
- Archived orders remain available without appearing in the standard order queue
- Admin and server actions re-check authorization against the database

---

## Security

- Argon2id password hashing
- Hashed, opaque database-backed session identifiers
- HTTP-only secure cookies in production
- Production `__Host-` session cookies
- Role checks in the proxy, layouts, pages, and server actions
- Origin and CSRF checks for mutations
- Zod validation on action inputs
- Database-backed rate limiting
- Sequelize parameter binding
- Security response headers and content security policy
- Password-reset tokens with expiry and single-use enforcement
- Account and session revocation after sensitive account changes

See [Production deployment](#production-deployment) for proxy, TLS, and reverse-proxy configuration.

---

## Internationalization and SEO

The application serves localized URLs:

```text
/sq/
/en/
/it/
```

The numeric product and category identifiers remain stable across locales, while translated titles and slugs generate canonical localized URLs.

The platform includes:

- Localized metadata and canonical URLs
- Hreflang and `x-default` declarations
- Dynamic XML sitemap
- Search engine robots configuration
- Product and breadcrumb structured data
- Open Graph metadata
- Private-page `noindex` behavior
- Locale-aware 404 and error pages

---

## Getting started

### Requirements

- Node.js 20.9 or newer (Node.js 22 LTS recommended)
- npm
- MySQL 8.0.16 or newer
- SMTP credentials only if email features are required
- A Cloudinary account only if product image uploads are required

### 1. Install dependencies

```bash
npm install
```

### 2. Configure MySQL

Create the database:

```bash
mysql -u root -p -e \
  "CREATE DATABASE shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

For deployed environments, create a dedicated application user and limit it to the required data operations.

### 3. Configure environment variables

```bash
cp .env.example .env.local
```

Generate a session secret:

```bash
openssl rand -base64 48
```

Set the generated value as `SESSION_SECRET`, then complete the database settings.

The required values are:

- `NEXT_PUBLIC_SITE_URL`
- `DB_HOST`
- `DB_PORT`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `SESSION_SECRET`

Optional integrations include SMTP, Cloudinary, trusted-proxy support, and deployment-specific site metadata.

The complete reference is maintained in [.env.example](.env.example).

### 4. Initialize the database

```bash
npm run db:migrate
npm run db:seed
```

The migration scripts apply the complete schema and incremental migrations. The seed script creates the initial catalog and an administrator account.

Set these seed-only values in `.env.local`:

```dotenv
ADMIN_NAME=Administrator
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-a-strong-password
```

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Available commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm start` | Run the production server |
| `npm run typecheck` | Run TypeScript validation |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:seed` | Seed the catalog and first administrator |
| `npm run qr` | Generate a QR code for the configured site URL |
| `python3 scripts/check-messages.py` | Check localization key consistency |

Generate a QR code for a specific URL:

```bash
npm run qr -- https://shop.example.com
```

---

## Project structure

```text
src/app/[locale]/          Localized storefront and administration pages
src/actions/               Server actions for auth, cart, orders, reviews, and admin
src/components/            Storefront, account, checkout, and admin components
src/lib/auth/              Sessions, password hashing, tokens, and authorization guards
src/lib/db/                Sequelize connection and models
src/lib/email/             SMTP delivery and multilingual templates
src/lib/services/          Catalog, order, inventory, contact, and admin domain services
src/lib/security/          CSRF, origin checks, and database-backed rate limits
src/lib/validation/        Zod input schemas
src/i18n/                  Locale routing and translation configuration
db/migrations/             Authoritative schema and incremental migrations
scripts/                   Migration, seed, QR, and localization tools
messages/                  Albanian, English, and Italian translations
public/                    PWA assets, offline page, icons, and product images
docs/                      Database diagram and diagram generation script
```

The database relationship diagram is available in [PNG](docs/database-diagram.png), [SVG](docs/database-diagram.svg), and [DOT](docs/database-diagram.dot) formats.

---

## Administrator guide

1. Sign in with the seed or provisioned administrator account.
2. Open **Admin** from the account menu.
3. Create categories and brands.
4. Add products with translated titles, descriptions, pricing, images, and stock settings.
5. Manage stock through **Inventory**; every change is audited.
6. Process customer orders through pending, confirmed, and delivered statuses.
7. Review pending cancellations and update them from the cancellation workflow.
8. Archive completed orders, reply to support messages, or moderate reviews as needed.

Administrative pages are staff-facing and are not indexed as public storefront content.

---

## Email configuration

SMTP is optional. When configured, the platform supports:

- Password-reset emails
- Low-stock administrator alerts
- Cancellation and order-related notifications
- Staff-facing support workflows

Example:

```dotenv
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=smtp-user
SMTP_PASSWORD=smtp-password
EMAIL_FROM="checko.al <no-reply@example.com>"
ADMIN_ALERT_EMAIL=operations@example.com
```

Contact-form messages are saved in MySQL even without SMTP.

---

## Cloudinary configuration

Product uploads use a server-side authenticated route and an allow-listed Cloudinary account.

```dotenv
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

Images are stored under the `shop/products` folder. Never expose API secrets in browser code or public repository files.

---

## Production deployment

### Build and run

```bash
npm run db:migrate
npm run build
npm start
```

The application should be deployed behind HTTPS. Set `NEXT_PUBLIC_SITE_URL` to the public domain before building.

### Recommended deployment checklist

- Provision MySQL 8.0.16 or newer
- Use a least-privilege database account for the application
- Keep migration privileges separate
- Set a strong, persistent `SESSION_SECRET`
- Enable HTTPS and HSTS
- Set database and SMTP secrets through the hosting environment
- Run regular MySQL backups
- Verify migrations before deployments
- Configure application and database monitoring
- Set `TRUST_PROXY=true` only behind a trusted reverse proxy
- Ensure the proxy overwrites forwarding headers used for rate limiting
- Restrict Cloudinary credentials and allowed upload origins

The health endpoint is available at:

```text
GET /api/health
```

### Reverse proxies

If deployed behind nginx, Vercel, Cloudflare, or another proxy, set `TRUST_PROXY=true` only when the proxy is trusted to set or append `x-real-ip` and `x-forwarded-for`. Incorrect proxy configuration can weaken per-IP rate limiting.

---

## PWA behavior

checko.al includes installable PWA metadata, application icons, an install prompt, and an offline fallback. The service worker does not cache private account or order data.

Supported install behavior depends on the browser and device. Chrome and Edge typically expose an install action, while iOS users can use **Share → Add to Home Screen**.

---

## Data and privacy

The application stores account, address, order, inventory, contact, review, session, and rate-limit records in MySQL. Production operators should:

- Use HTTPS for every public and administrative request
- Restrict database and backup access
- Rotate credentials on a documented schedule
- Delete or anonymize customer data according to applicable retention policies
- Publish accurate terms, privacy, and cancellation policies
- Keep the public site URL and legal policies aligned with the deployed business

Legal and policy pages are available in the application and can be maintained by administrators or developers.

---

## Translation maintenance

Storefront translations are stored in:

```text
messages/sq.json
messages/en.json
messages/it.json
```

Check for missing or unused keys:

```bash
python3 scripts/check-messages.py
```

---

## Contributing

Contributions should preserve transactional order behavior, inventory integrity, authorization boundaries, and localization consistency.

Before submitting changes:

```bash
npm run typecheck
npm run build
python3 scripts/check-messages.py
```

---

## Support

For operational issues, contact the system administrator or the configured store operations address.

For application defects, include:

- Environment and Node.js version
- Reproduction steps
- Affected locale and route
- Browser and device
- Relevant server logs without secrets or personal customer data
