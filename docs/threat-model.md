# Threat model: NOMAD Nepal online shop
<!-- threat-model-format: 1 -->

[All documentation](README.md)

Draft written on 30 December 2026 from the code, for the owner to check. Statements marked `(assumed)` come from
the project documents or a guess, not from code or configuration. Correct them, then remove this line.

## System
NOMAD Nepal is an online clothing shop for Nepal. One Express 5 server (`server/`) answers `/api`, serves the
React shop (`src/`) and serves Sanity Studio (`studio/`) at `/studio`. Customer, order and session data live in
Postgres through Prisma (`prisma/`). Products, prices, stock and website text live in Sanity, read by browsers from
Sanity's public CDN and written only by the server's token. Render runs one web service on the free plan in
Singapore with `NODE_ENV=production` (`render.yaml`). The shop has one owner (role ADMIN) and many customers
(assumed). No AI model is used: `package.json` has no AI package. Tests (`tests/`), `docs/` and the owner's
scripts (`scripts/`) do not ship to visitors; `scripts/` runs only on the owner's computer or in GitHub Actions.

Deployment facts:
- The server is public on the internet at Render's address or the owner's domain (`APP_ORIGIN`). One instance (assumed).
- Render sits in front with 3 proxy hops, set by `TRUST_PROXY_HOPS` in `render.yaml` (the number 3 is assumed correct).
- Postgres runs on Neon, which accepts connections from any address; the password protects it (assumed).
- The live server connects as `nomad_app`, which can read and change rows only (assumed). The owner login exists
  only as the GitHub secret `DATABASE_URL` (assumed).
- `AUTH_SECRET` and `SANITY_API_TOKEN` are kept in the `AppSecret` table (assumed for the live site; the code reads
  the table when the environment does not set them). `BACKUP_PASSPHRASE` is there too (assumed).
- A fresh Sanity token is made only on the owner's computer, about every 30 minutes, and saved to `AppSecret`.
- The Sanity dataset `production` is public: anyone can read it (assumed). It holds no personal data (assumed).
- Every shop page except `/login`, `/privacy`, `/terms` and `/returns` sends the browser to sign in. This is a
  browser redirect in `src/App.tsx`; the server checks each API request itself.

## Principals
- P1 Anonymous visitor: anyone on the internet. Controls: every request to the public address; sign-up, sign-in
  and forgot-password bodies; order lookup and cancel bodies (order number and phone); reads of the public Sanity
  CDN. Trusted for: nothing.
- P2 Signed-in customer: a person with a CUSTOMER account. Controls: their own name, username, email, phone and
  password; bag and saved lists; order items, delivery address text and idempotency keys. Their name, phone and
  address are shown on the owner's admin screens. Trusted for: reading and changing their own data only.
- P3 Another website: a page the visitor or the owner opens in the same browser. Controls: cross-site requests that
  carry the shop cookie (it is `SameSite=Lax`), framing attempts, `postMessage`. Trusted for: nothing.
- P4 Shop owner (ADMIN): signs in to the shop with an ADMIN account, and to Sanity with a Sanity login.
  Controls: products, prices, stock, photos, website text, wallet numbers and QR codes, order status, payment
  marks, customer password resets. Trusted for: all shop data. Not trusted to see server secrets through the app.
- P5 GitHub Actions and the owner's computer: hold the owner database login, apply migrations, make backups,
  make Sanity tokens, promote an account to ADMIN (`scripts/promote-admin.ts`). Trusted for: everything.
- P6 Sanity and Render: Sanity stores the catalogue and answers the server's price and stock queries; Render runs
  the server, holds `DATABASE_URL` and sets the forwarding headers. Trusted for: everything they host.

## Assets
- A1 Customer data: names, phones, emails, addresses, order history (`User`, `Address`, `Order`).
- A2 Accounts: password hashes and `Session` rows. `AUTH_SECRET` signs every session cookie: with it anyone can
  sign in as any account, the owner included.
- A3 The ADMIN role: every admin route, all customer data, password resets, catalogue changes.
- A4 The Sanity write token: changes prices, stock, website text and the wallet QR codes customers pay to.
- A5 Order integrity: prices, delivery, VAT, totals, order status and payment status.
- A6 Stock counts in Sanity and the `stockHold` records that say which order holds which stock.
- A7 The owner database login, `BACKUP_PASSPHRASE` and the nightly backups.

## Wanted
All entries are assumed: the owner has not ranked them yet.
- W1 Anyone without the ADMIN role reaches an `/api/admin` route or admin data. Where: S3, S1. Why: A3 opens all
  other assets. (assumed)
- W2 A visitor or customer reads or changes another customer's orders, address, bag, saved items, account or data
  download, or cancels their order. Where: S2, S1. Why: A1 is personal data. (assumed)
- W3 A value from `AppSecret`, the Sanity write token, `AUTH_SECRET` or a database login reaches a browser, an API
  answer, a log line or a backup file. Where: S6, S7, S5. Why: each one gives A2, A4 or A7. (assumed)
- W4 A shopper changes the price, delivery charge, VAT or total of an order, or orders an item that is not for
  sale. Where: S2. Why: A5. (assumed)
- W5 Stock is taken twice or returned twice for one order, or an order changes state after the owner handled it.
  Where: S2, S4, S3. Why: A6 and A5. (assumed)
- W6 Text or links stored by a customer or in Sanity run script in the owner's Studio or admin pages, or on another
  customer's page; or someone other than the owner changes the wallet numbers or QR codes. Where: S5, S3. Why: A3
  and money sent to the wrong person. (assumed)
- W7 Sign-in limits, sign-out, a password change or the owner's password reset can be bypassed, or a session
  cookie can be forged or kept alive. Where: S1. Why: A2. (assumed)
- W8 A pull request or a branch other than `main` reaches the live database or Render, or a pipeline leaks the owner
  login. Where: S7. Why: A7. (assumed)

## Not wanted
- N1 The Neon database accepts connections from any address. Reason: accepted risk; the IP allow list needs a paid
  plan, and the random password protects it. Source: `docs/review-security-audit.md` (Database private, action 3).
- N2 Rate limits are kept in the server's memory, reset on restart and are not shared between servers. Reason:
  accepted for one server. Source: `docs/review-security-audit.md` (Smaller points), `docs/review-gaps-found.md` (5).
- N3 Sign-up still lets someone find out, by trying many emails, whether an email has an account. Reason: accepted
  risk; only an emailed sign-up link would close it, and the sign-up limit makes it slow. Source:
  `docs/review-security-audit.md` (Smaller points).
- N4 Advisories in Sanity Studio's own build tools. Reason: they do not run on the live site. Source:
  `docs/review-security-audit.md` (Packages up to date).

## Validation
- V1 A finding names the request (method, path, body, cookie or none), the principal (P1 to P6) that sends it, and
  the handler path from `server/index.ts` to the operation it reaches.
- V2 A finding about another customer's data shows two accounts and the value from one that the other reads or
  changes.
- V3 Browser checks are not controls: the redirects in `src/App.tsx`, the Studio gate in
  `studio/components/ShopSignIn.tsx` and hidden buttons. A finding shows what the server answers.
- V4 A finding about Sanity content says who can write it: the server's token through the admin API (P4), or a
  Sanity project member in Studio (P4, assumed to be the owner only).
- V5 A rate-limit finding works against one server with `TRUST_PROXY_HOPS=3`, and does not depend on a restart (N2).
- V6 `npm run test:passwords` and `npm run test:fit` check the password rules and the size finder without a database.
- V7 `npm run test:api` needs a running API and writes to the database `DATABASE_URL` points at: it creates
  accounts, makes one ADMIN and deletes rows. Run it only against a throwaway database, as CI does, never the live
  one. On the owner's computer the locked copy of `DATABASE_URL` points at the live database.

## Surfaces
### S1 Sign-in and accounts
- paths: `server/index.ts`, `server/account.ts`, `server/passwords.ts`, `server/validation.ts`
- reached by: P1, P2, P3
- input: JSON bodies of `/api/auth/register`, `/login`, `/forgot`, `/profile`, `/logout`, `/api/account/data`,
  `/api/account/delete`; the `nomad_session` cookie.
- invariants:
  - I1 Passwords are stored only as Argon2id hashes. An old bcrypt hash is replaced after a correct sign-in.
    Enforced: `server/passwords.ts` `hashPassword`, `checkPassword`.
  - I2 The session cookie is HttpOnly, `SameSite=Lax`, Secure in production, and an HS256 token signed with
    `AUTH_SECRET`. Enforced: `server/index.ts` `setSessionCookie`, `createSession`.
  - I3 A cookie counts only while its `Session` row exists, belongs to the same user and has not expired, and while
    its password mark matches the current hash. Role is read fresh from the database. Enforced: `server/index.ts`
    `readSession`.
  - I4 Sign-out deletes the session row. A new password deletes every session of that user. Enforced:
    `server/index.ts` `/api/auth/logout`, `/api/auth/profile` handlers.
  - I5 Wrong sign-ins are limited to 10 per connection and 50 per account in 15 minutes; sign-up, forgot-password,
    profile changes and account deletion are limited too. Enforced: `server/index.ts` `authLimiter`,
    `accountLoginLimiter`, `registerLimiter`, `forgotLimiter`; `server/account.ts` `deleteLimiter`.
  - I6 An unknown username is checked against a dummy hash, and forgot-password gives the same answer for every
    name. Enforced: `server/passwords.ts` `dummyHash`; `server/index.ts` `/api/auth/forgot`.
  - I7 Changing the profile needs the current password. Deleting the account needs the password and is refused for
    accounts that are not CUSTOMER. Enforced: `server/index.ts` `/api/auth/profile`; `server/account.ts`
    `accountRouter`.
- sinks: `prisma.user.create`, `prisma.user.update`, `prisma.user.delete`, `prisma.session.*`, the session cookie.

### S2 Shopping and orders
- paths: `server/orders.ts`, `server/shopper.ts`, `shared/pricing.ts`
- reached by: P1 (order lookup and cancel), P2, P3
- input: bag and saved lists; order items, name, phone, address, payment method and idempotency key; order number
  and phone for lookup and cancel.
- invariants:
  - I8 Bag, saved items, saved address and the order list use only the user id of the signed-in session, never an
    id from the request. Enforced: `server/shopper.ts` `shopperRouter`; `server/orders.ts` `ordersRouter`
    (`/addresses`, `/orders`).
  - I9 Order lookup and cancel give an order only to its owner's session, or to a caller who sends the last 10
    digits of the phone on that order. Both are limited to 40 tries per 15 minutes. Enforced: `server/orders.ts`
    `findOwnOrder`, `lookupLimiter`.
  - I10 The browser sends only product, size, colour and quantity. The server reads live, active products from
    Sanity and works out the subtotal, delivery, VAT and total itself. Enforced: `server/orders.ts` `orderSchema`,
    `POST /orders`; `shared/pricing.ts` `priceOrder`.
  - I11 Placing an order needs sign-in. One idempotency key makes one order, and a key used by another account is
    refused. An account can have at most 5 waiting orders, and a connection can place 20 an hour. Enforced:
    `server/orders.ts` `answerWithExisting`, `MAX_WAITING_ORDERS`, `placeLimiter`.
  - I12 A customer can cancel only a PENDING order whose stock is taken, in one conditional update. Enforced:
    `server/orders.ts` `/orders/cancel`.
- sinks: `prisma.order.create`, `prisma.order.updateMany`, `prisma.address.create`, `prisma.user.update`,
  `takeStock`.

### S3 Admin API
- paths: `server/catalog.ts`, `server/customers.ts`, `server/orders.ts`, `server/index.ts`
- reached by: P4; P1, P2 and P3 can send the requests and must be refused.
- input: product and settings JSON, photo bytes, section names, order ids and status, customer ids, search text.
- invariants:
  - I13 Every route under `/api/admin` runs `requireAdmin` first, which needs a valid session with role ADMIN.
    Enforced: `server/index.ts` `requireAdmin`; `server/catalog.ts` `catalogRouter` and `server/customers.ts`
    `customersRouter` (`router.use(requireAdmin)`); `server/orders.ts` admin routes.
  - I14 Customer tools list and change only CUSTOMER accounts. A reset makes a random password, stores only its
    hash, ends all that customer's sessions and sets `mustChangePassword`. Until the customer picks their own, the
    server answers only sign-in, profile and sign-out for that session. Enforced: `server/customers.ts`
    `customersRouter`, `makePassword`; `server/index.ts` (the `/api` check after the sign-in routes).
  - I15 Order status moves only along `allowedFrom` and only while stock is taken. Only a cancelled order whose
    stock is back can be deleted. Enforced: `server/orders.ts` `allowedFrom`, `PATCH` and `DELETE /admin/orders/:id`.
  - I16 Uploads are at most 10 MB, and their first bytes must be JPG, PNG or WebP. Enforced: `server/catalog.ts`
    `isPhoto`, `POST /images`.
  - I17 Product and settings bodies pass zod schemas. Links must start with `https://`, wallet numbers have 10
    digits. Product saves carry a revision check. Social links typed in Studio must be `https://` too, and the shop
    leaves out any other link. Enforced: `server/catalog.ts` `productSchema`, `settingsSchema`, `link`,
    `ifRevisionId`; `studio/schemas/siteSettings.ts` `httpsOnly`; `src/sanity/settings.ts` `safeSettings`.
  - I18 The one raw SQL query, the admin order search, uses Prisma's tagged template with `%` and `_` escaped.
    Enforced: `server/orders.ts` `GET /admin/orders`.
- sinks: `sanityWriteClient` create, patch, delete and asset upload; `prisma.user.updateMany`; `prisma.order.*`.

### S4 Stock in Sanity
- paths: `server/inventory.ts`, `server/stockSweeper.ts`
- reached by: P2 and P4 through S2 and S3; P6 answers.
- input: order lines; product documents and `stockHold` records read back from Sanity.
- invariants:
  - I19 Taking stock and writing the order's `stockHold` record happen in one Sanity transaction with revision
    checks. Stock never goes below zero, and inactive products are refused. Enforced: `server/inventory.ts`
    `changeStock`, `takeStock`.
  - I20 Giving stock back reads the `stockHold` record and deletes it in the same transaction, guarded by its
    revision, so stock comes back at most once. Enforced: `server/inventory.ts` `giveBackStock`, `changeStock`.
  - I21 An order's `stockState` changes only by conditional updates (TAKING to TAKEN, RETURNING to RETURNED).
    Enforced: `server/stockSweeper.ts` `settleReturn`, `startStockSweeper`; `server/orders.ts` `POST /orders`.
  - I22 Values from requests reach Sanity queries only as parameters (`$id`, `$ids`, `$slug`), never in the query
    text. Enforced: `server/orders.ts`, `server/catalog.ts`, `server/inventory.ts` `fetch` calls.
- sinks: `transaction.commit`, `writer.delete`.

### S5 Browser shop and Studio
- paths: `src/**`, `index.html`, `studio/components/*.tsx`, `studio/schemas/*.ts`, `studio/*.ts`
- reached by: P1, P2, P3, P4, P6
- input: API answers (customer names and addresses on admin screens), Sanity content and links, `postMessage`.
- invariants:
  - I23 The browser's Sanity client has no token and reads the public CDN only. Enforced: `src/sanity/client.ts`
    `sanityClient`.
  - I24 Studio acts on a message only when it comes from its own admin frame and carries a string item id, which it
    checks in Sanity before opening. Enforced: `studio/components/ShopAdmin.tsx` `ShopAdmin`.
  - I25 Studio shows its tools only after `/api/auth/me` returns an ADMIN account. This is a door, not the lock
    (see I13). Enforced: `studio/components/ShopSignIn.tsx` `ShopSignIn`.
- sinks: React rendering, `href` attributes built from Sanity settings, the admin iframe.

### S6 Start-up, secrets and logs
- paths: `server/boot.ts`, `server/env.ts`, `server/secrets.ts`, `server/localToken.ts`, `server/hosting.ts`,
  `server/observability.ts`, `scripts/*`
- reached by: P5, P6
- input: environment variables, `AppSecret` rows, the Windows-locked `DATABASE_URL`, Sanity token answers.
- invariants:
  - I26 The server loads only `AUTH_SECRET` and `SANITY_API_TOKEN` from `AppSecret`, and logs their names, never
    their values. Enforced: `server/secrets.ts` `STORED_SECRETS`, `loadStoredSecrets`; `server/boot.ts`.
  - I27 New Sanity tokens are made only when the server is not in production and not on Render. Enforced:
    `server/localToken.ts` `isOwnComputer`, `ensureLocalToken`, `rotateLocalToken`.
  - I28 Database connections check the server certificate (`verify-full`). Enforced: `server/env.ts`
    `verifiedDatabaseUrl`.
  - I29 Request logs keep the route, status and time, not bodies or cookies. Errors answer with a fixed message.
    Enforced: `server/observability.ts` `requestLog`; `server/index.ts` final error handler.
  - I30 The test stand-in for Sanity is ignored in production. Enforced: `server/inventory.ts` `sanityClient`.
- sinks: `process.env`, `saveNamedSecret`, log output.

### S7 Pipelines, deploy and database changes
- paths: `.github/workflows/*.yml`, `render.yaml`, `prisma/schema.prisma`, `prisma/migrations/**`, `package.json`,
  `package-lock.json`, `studio/package.json`, `studio/package-lock.json`
- reached by: P5, P6; anyone who opens a pull request starts the checks.
- input: repository contents, pull requests, GitHub secrets.
- invariants:
  - I31 Workflows run with `permissions: contents: read`. Enforced: `.github/workflows/ci.yml`,
    `.github/workflows/backup.yml` `permissions`.
  - I32 The live database secret is used only by `update-live-database`, which runs only on a push to `main` after
    `build-and-test` passes. Pull request checks use a throwaway Postgres. Enforced: `.github/workflows/ci.yml`
    `update-live-database` `if`, `needs`.
  - I33 Render deploys only after the checks pass, and `DATABASE_URL` is not stored in the file. Enforced:
    `render.yaml` `autoDeployTrigger: checksPass`, `sync: false`.
  - I34 Backups leave out the rows of `AppSecret`. Enforced: `.github/workflows/backup.yml` `pg_dump
    --exclude-table-data`; `scripts/backup.ts`.
- sinks: `prisma migrate deploy` on the live database, the backup file, Render builds.

## Global invariants
- G1 Every API request other than GET or HEAD must carry an `Origin` from the allowed list, or it gets 403.
  Enforced: `server/index.ts` origin middleware; `server/hosting.ts` `readOrigins`.
- G2 JSON bodies are at most 64 KB, and each handler checks its body with a zod schema before use. Enforced:
  `server/index.ts` `express.json`; schemas in each router.
- G3 Shop pages get a content policy that allows scripts only from the shop and framing only by the shop, plus
  HSTS in production. Studio gets its own policy: scripts only from itself, its two inline scripts named by
  fingerprint, and Sanity's loader. Enforced: `server/index.ts` `shopHeaders`, `studioHeaders`.
- G4 The whole API allows 600 requests a minute per connection, counted after `TRUST_PROXY_HOPS` proxies.
  Enforced: `server/index.ts` `rateLimit`, `trust proxy`.
- G5 Database access goes through Prisma with parameters. Enforced: `server/index.ts`, `server/orders.ts`,
  `server/account.ts`, `server/shopper.ts`, `server/customers.ts` `prisma` calls.
