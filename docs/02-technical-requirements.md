# 2. Technical requirements

[All documentation](README.md) · Previous: [1. Product requirements](01-product-requirements.md) · Next: [3. App flow](03-app-flow.md) · Drawing: [02-technical-requirements.drawio](02-technical-requirements.drawio)

What the shop is built on, the exact versions, and the rules for adding anything new, so nobody has to guess
halfway through. Versions are the ones installed on 27 December 2026; `package-lock.json` is the source of truth.

## The parts

```mermaid
flowchart LR
  browser([Phone browser<br/>React shop]) -- "/api" --> server[Express server<br/>on Render]
  browser -- "products, photos" --> cdn[Sanity CDN]
  owner([Owner]) --> studio[Sanity Studio<br/>/studio]
  studio -- "/api/admin" --> server
  server -- Prisma --> db[(Neon Postgres)]
  server -- "prices, stock" --> sanity[(Sanity)]
```

One server serves the shop's pages, Studio's pages and the API from one address, so the API needs no CORS. Only
Sanity keeps a CORS list, for Studio: the Render address, and localhost 5173 and 3333 for work on the owner's computer.
More in [The big picture](architecture.md).

## Stack

| Layer | Tool | Version | Why this one |
| --- | --- | --- | --- |
| Runtime | Node.js | 24 (pinned in `package.json` `engines`, used by CI and Render) | One language from browser to server. |
| Language | TypeScript | 7.0.2 | Strict types everywhere: shop, server and Studio. |
| Shop UI | React | 19.3.1 | Current version; `<title>` works inside page components. |
| Routing | react-router-dom | 7.18.8 | Data router, scroll restoration. |
| Shop state | zustand | 5.1.1 | Small; `persist` keeps the bag on the device. |
| Styles | Tailwind CSS | 4.3.5 | Only for its theme tokens and reset; the shop's own CSS is in `src/index.css` and `src/App.css`. |
| Icons | lucide-react | 1.96.0 | One icon set, ISC licence. |
| Fonts | Anek Latin and Anek Devanagari (Fontsource) | 6.0.0 | Served by the shop itself, OFL-1.1. Never load fonts from Google. |
| Build | Vite | 8.4.6 | Also writes `third-party-licenses.md`. |
| Server | Express | 5.3.0 | Async errors reach the error handler without wrappers. |
| Validation | zod | 4.6.7 | Every request body and query is parsed before use. |
| Database | PostgreSQL on Neon | 18 | Managed, free tier, branches for testing. |
| Database access | Prisma with `@prisma/adapter-pg` and `pg` | 7.10.1 / 8.23.1 | Typed queries and migrations. One raw query (the admin's order search), with the typed text sent as a separate value. |
| Sessions | jose (JWT, HS256) | 6.3.1 | Signed cookie naming a row in the `Session` table, checked against the database on every request. |
| Passwords | @node-rs/argon2 (Argon2id) | 2.2.2 | OWASP settings. bcryptjs 3.0.3 stays only to upgrade old hashes. |
| Security headers | helmet | 8.3.1 | Content policy, HSTS, no framing. |
| Rate limits | express-rate-limit | 8.7.6 | In memory, so one server only. |
| Compression | compression | 1.8.2 | Brotli or gzip. |
| Products, stock, photos | Sanity (Content Lake, CDN, `@sanity/client`) | client 8.18.0, API `2025-02-19` | The owner edits in Studio; the shop reads from the CDN. |
| Admin | Sanity Studio | 7.1.0 | The only admin: Today, Items and website, and Orders and customers (the shop's own pages, inside Studio). |
| Admin look | `@sanity/ui` `buildTheme` | 4.4 | The shop's colours and Anek Latin in Studio (`studio/theme.ts`). |
| Settings | dotenv | 18.0.10 | Reads `.env.local`, which holds no secrets. Loaded through `server/env.ts`, which also unlocks the vault. |
| QR codes | qrcode.react 4.2.0, jsqr 1.4.0 | | Show and read the owner's own wallet QR pictures. |
| Hosting | Render web service, free plan, Singapore | | Zero-downtime deploys; sleeps after 15 quiet minutes. |
| Code, checks, backups | GitHub, GitHub Actions | | CI on every push; nightly encrypted backup. |
| Lint | oxlint | 1.99.0 | Fast; includes React rules. |
| Dev tools | tsx 4.23.16, concurrently 10.1.0 | | Run TypeScript directly; run shop, API and Studio together. |

## Rules

- **Adding a package** needs a reason that the code above cannot cover. Check its licence: MIT, ISC, BSD, Apache-2.0,
  0BSD and OFL are fine; ask first for anything GPL, AGPL or with no licence. Run `npm audit` after.
- **No trackers.** No analytics, advertising pixels, chat widgets or other third-party scripts. The content policy
  (`server/index.ts`) blocks scripts from anywhere but the shop, and the [privacy policy](/privacy) promises none.
  Adding one means changing both, and asking visitors' permission first.
- **No new outside services** without adding them to the "Who else handles your data" table in the privacy policy.
- **Prices, stock and anything trusted** are worked out on the server, never taken from the browser.
- **No caching layer** (Redis or similar). Browsing already comes from Sanity's CDN; the server's own reads are stock
  and orders, which must be live.
- **One server.** Rate limits live in memory. Running two needs a shared store first.
- **Database changes** go through a Prisma migration in `prisma/migrations/`. GitHub applies them to the live database after its checks pass, with the owner login.

## Settings (environment variables)

No secret is kept in a project file. `DATABASE_URL` is locked with Windows' encryption (DPAPI) to the owner's Windows account on their computer (`npm run vault`, `server/env.ts`) and set in Render's dashboard. `AUTH_SECRET`, `SANITY_API_TOKEN` and `BACKUP_PASSPHRASE` live in the database table `AppSecret` (`server/secrets.ts`); a value in the environment is used first. `.env.local` keeps only settings that are not secret. None are ever in git. The names:

| Name | Used by | What it is |
| --- | --- | --- |
| `DATABASE_URL` | server, backups | Neon connection string, pooled, `sslmode=require` (the code makes it `verify-full`). On this computer and on Render it is the limited `nomad_app` login (rows only). The GitHub secret of the same name is the owner login, used only to apply database updates and make backups. |
| `AUTH_SECRET` | server | 32+ random characters that sign sessions. Kept in `AppSecret` |
| `SANITY_API_TOKEN` | server | Sanity Editor token: prices, stock, admin edits. Kept in `AppSecret`; replaced every 30 minutes by the owner's computer while the shop runs there (`SANITY_TOKEN_ROTATE_MINUTES`) |
| `APP_ORIGIN` | server | The shop's own address(es); other sites cannot send changes |
| `TRUST_PROXY_HOPS` | server | Proxies in front of the server; 3 on Render |
| `NODE_ENV` | server | `production` on Render: Secure cookie, HSTS, serves the built pages |
| `KEEP_AWAKE` | server | `true` makes the server visit itself so Render's free plan does not sleep |
| `SANITY_TOKEN_ROTATE_MINUTES` | server, owner's computer only | How often a fresh Sanity token is made; 30 if not set, at least 5 |
| `VITE_SANITY_PROJECT_ID`, `VITE_SANITY_DATASET` | shop | Public: which Sanity project to read |
| `BACKUP_PASSPHRASE` | backups (GitHub secret) | Encrypts the nightly backup |

## Commands

| Command | Does |
| --- | --- |
| `npm run dev:all` | Shop (5173), API (3001) and Studio (3333) together. Renews the local Sanity token and makes a daily backup first. |
| `npm run build` | Typecheck, build the server, build the shop |
| `npm start` | Run the built server (what Render runs) |
| `npm run lint` | oxlint |
| `npm run test:passwords`, `npm run test:fit` | Unit tests, no database |
| `npm run test:api` | API tests. They create and delete test accounts in the database `DATABASE_URL` points at. |
| `npm run vault -- set\|check\|remove DATABASE_URL` | Lock the database address to your Windows account, check it, or remove it |
| `npm run db:migrate` / `db:deploy` | Make / apply migrations. The live database gets them from GitHub after the checks pass, not from this computer. |
| `npm run db:backup`, `db:backup:get` | Back up now / fetch the latest GitHub backup |

## API

Every change (POST, PUT, PATCH, DELETE) must come from the shop's own address. "Signed in" means a valid
`nomad_session` cookie; "admin" means signed in with the ADMIN role.

| Route | Who | Does |
| --- | --- | --- |
| `GET /api/health` | anyone | Health check for Render |
| `POST /api/auth/register` | anyone | Make an account (both boxes must be ticked) |
| `POST /api/auth/login` | anyone | Sign in |
| `POST /api/auth/forgot` | anyone | Ask the owner for a new password |
| `GET /api/auth/me` | signed in | Who is signed in |
| `PUT /api/auth/profile` | signed in | Change details or password |
| `POST /api/auth/logout` | anyone | Sign out on this device; the server deletes the session, so a copied cookie stops working |
| `GET`, `PUT /api/shopper` | signed in | Read or save the bag and saved items |
| `GET /api/account/data` | signed in | Download everything kept about the account |
| `POST /api/account/delete` | signed in (customer) | Delete the account |
| `GET /api/addresses` | signed in | The last delivery address |
| `GET /api/orders` | signed in | Own orders |
| `POST /api/orders` | signed in | Place an order |
| `POST /api/orders/lookup`, `/cancel` | anyone with number + phone | Open or cancel one order |
| `GET /api/admin/orders`, `PATCH`, `DELETE /api/admin/orders/:id` | admin | Orders (delete: cancelled orders only) |
| `GET /api/admin/customers`, `POST /api/admin/customers/:id/password` | admin | Customers, 50 a page (`cursor`); new password, which signs the customer out and must be replaced at their next sign-in |
| `/api/admin/products`, `/sections`, `/images`, `/settings` | admin | Catalogue edits |
| `GET /api/admin/waiting`, `/speed` | admin | Menu counts, speed |

## Limits to know

- Render's free plan sleeps after 15 quiet minutes; the first visit after that takes a few seconds (unless `KEEP_AWAKE`).
- Neon's free plan has no IP allow list, so the database password is the protection.
- Sign-in bursts would slow down well before 100 a second on the free plan ([Gaps found](review-gaps-found.md)).
- Prisma 8 changes how the client is loaded; it is a separate upgrade ([Implementation plan](06-implementation-plan.md)).
