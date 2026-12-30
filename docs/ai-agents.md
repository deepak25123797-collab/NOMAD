# Guide for AI coding agents

[All documentation](README.md)

Read this before changing anything in this repository. It is written for AI coding assistants (Claude Code, Copilot,
Cursor and similar) and for anyone pairing with one. It says what the project is, where things are, how to check a
change, and the rules that must not be broken. Checked against the code on 30 December 2026.

## The project in five lines

- **NOMAD Nepal** sells unisex clothes and bags online, delivered anywhere in Nepal. Cash on delivery, eSewa, Khalti.
- **Shop:** React 19 + Vite 8 in `src/`. **API:** Express 5 + Prisma 7 in `server/`. **Admin:** Sanity Studio 7.1 in `studio/`.
- **Data:** accounts, sessions and orders in Neon Postgres 18; products, stock, photos and website text in Sanity
  (project `mivmcb1n`, dataset `production`).
- **Live:** https://nomad-nepal-store.onrender.com, on Render (Singapore, free plan), deployed from `main`.
- **The GitHub repository is public.** Treat every file and commit as published.

More: [The big picture](architecture.md), [1. Product requirements](01-product-requirements.md),
[2. Technical requirements](02-technical-requirements.md), [Design system](design-system.md).

## Where to change what

| To change | Edit |
| --- | --- |
| A page | `src/pages/`, routes in `src/App.tsx` |
| A shared piece of the shop | `src/components/` |
| Colours, fonts, base styles | `src/index.css` (`@theme`); layouts and components in `src/App.css` |
| Delivery prices and VAT | `shared/pricing.ts` (the shop and the server both read it) |
| Search words, size finder, colours | `src/lib/search.ts`, `src/lib/fit.ts`, `src/lib/colours.ts` |
| An API route | `server/index.ts` (auth), `orders.ts`, `account.ts`, `shopper.ts`, `customers.ts`, `catalog.ts` |
| Stock in Sanity | `server/inventory.ts`; the every-minute repair in `server/stockSweeper.ts` |
| The database | `prisma/schema.prisma`, then a migration in `prisma/migrations/` |
| Policy pages (privacy, terms, returns) | `src/pages/LegalPages.tsx`, `src/lib/legal.ts` |
| Studio fields | `studio/schemas/` (`product.ts`, `siteSettings.ts`, `options.ts`) |
| Studio pages and look | `studio/sanity.config.ts`, `studio/components/` (Today, ShopSignIn, ShopAdmin, Brand), `studio/theme.ts` |
| Orders and customers screens | `src/pages/admin/` (shown inside Studio's Orders tab as an iframe) |
| Secrets and start-up | `server/boot.ts`, `server/secrets.ts`, `server/env.ts`, `server/localToken.ts` |
| Checks, live database updates, backups | `.github/workflows/ci.yml`, `backup.yml`; Render settings in `render.yaml` |

## Commands

| Command | Does |
| --- | --- |
| `npm install` and `npm install --prefix studio` | Install the shop and Studio |
| `npm run dev:all` | Shop on 5173, API on 3001, Studio on 3333/studio. First renews the local Sanity token and makes the daily backup |
| `npm run lint` | oxlint |
| `npm run build` | Typecheck, build the server and the shop |
| `npm run studio:build` | Build Studio |
| `npm run test:passwords`, `npm run test:fit` | Unit tests, no database |
| `npm run test:api` | API tests against the database `DATABASE_URL` points at. **On the owner's computer that is the live database.** |
| `npm run db:migrate` | Make a migration after changing the schema (on a test database) |

The shell is Windows (PowerShell, or Git Bash). Node 24 is pinned in `package.json`.

## Rules that must not be broken

### Secrets

1. **No secret in any file**, not even `.env.local`. `AUTH_SECRET`, `SANITY_API_TOKEN` and `BACKUP_PASSPHRASE` live in
   the database table `AppSecret`. `DATABASE_URL` is locked to the owner's Windows account (`npm run vault`) and kept
   in Render's settings. `.env.local` holds only settings that are not secret.
2. **Never print, log, paste or commit a secret value**, and never give one a `VITE_` prefix: anything with `VITE_` is
   sent to every browser.
3. **No API route may read or return `AppSecret`.** Backups leave its rows out; keep it that way.
4. Never commit backups (`*.dump`, `*.locked`), customer data or screenshots that show any of the above.

### The live system

5. **Do not write to the live database, live Sanity or the live shop without the owner's explicit approval.** That
   includes placing test orders, editing products, running migrations against it, and `npm run test:api` on the
   owner's computer.
6. **Migrations reach the live database only through GitHub.** Push to `main`; the `update-live-database` job applies
   them with the owner login after the checks pass. Render never runs migrations, and the shop's own login
   (`nomad_app`) cannot create, change or drop tables.
7. **Test on a throwaway database** (a Neon branch, or in-memory PGlite) with a stand-in for Sanity
   (`SANITY_TEST_HOST`). Never point tests at live data.
8. **`git push`, setting GitHub secrets, and changes in the Render, Neon or Sanity dashboards need the owner's
   approval** each time.

### What the shop promises

9. **Prices, totals, delivery and stock are worked out on the server.** Never trust a price from the browser.
10. **No trackers**: no analytics, ad pixels, chat widgets or third-party scripts. The content policy blocks them and
    the privacy policy promises none. Do not add Supabase, Clerk, PostHog or any other outside service.
11. **No customer data in Sanity.** Its CDN is public.
12. **The eSewa and Khalti QR picture is the owner's own upload.** Do not generate wallet QR codes: the wallet apps
    refused codes made by a computer.
13. **No dark patterns**: no pre-ticked boxes, invented scarcity ("Only N left" only at 3 or fewer real pieces),
    countdowns or hidden costs.
14. **New personal data** needs a row in [5. Backend schema](05-backend-schema.md) and in the privacy policy, in the
    same change, and a way to delete it.
15. **Policy pages must stay true to the code.** If a change affects what `src/pages/LegalPages.tsx` says, change both.

### Security basics

16. **Check roles on the server.** Every admin route uses `requireAdmin`; every customer query is filtered by the
    signed-in person's id. Hiding a button is not security.
17. **What people type is data, never a command.** Use Prisma's normal calls or its tagged `$queryRaw` template, never
    `$queryRawUnsafe`. Pass Sanity values as `$` parameters, never build query text from them. Never use
    `dangerouslySetInnerHTML`. If an AI model is ever added, the customer's words go in as data and the model gets no
    admin powers.
18. **Passwords only through `server/passwords.ts`** (Argon2id). Never store, log or send a password itself.
19. **A new route that can be repeated gets a rate limit,** like sign-in, orders and lookups do (`express-rate-limit`).
20. **Read the [threat model](threat-model.md) before changing a surface it lists,** and change its invariants in the
    same change when the code changes what they say.

## Things that catch people out

- **Scripts load settings through `server/env.ts`,** not `dotenv` directly. That is what unlocks `DATABASE_URL` from the
  vault. Run TypeScript with `tsx`.
- **The server starts from `server/boot.ts`,** which reads the secrets from the database and only then imports
  `server/index.ts`. Importing `index.ts` directly starts without them.
- **Sanity tokens are made only on the owner's computer** (`isOwnComputer()`: not production, not Render), every 30
  minutes while the shop runs, with the owner's Sanity CLI login. The live server never makes tokens; when one is
  refused it reads the newest from `AppSecret` and retries once.
- **The admin pages run inside Studio as an iframe.** `inStudio` (`src/pages/admin/studio.ts`) is true there.
  Opening `/admin` in the shop sends the owner to Studio.
- **Sanity UI reads colours as hex, or HSL in the old comma form only.** `studio/theme.ts` converts to hex.
- **Previewing a Studio component outside Studio** needs `import '@sanity/ui/styles.css'`, or its borders cover the content.
- **Rate limits live in memory** on one server. `TRUST_PROXY_HOPS=3` on Render is checked and correct.
- **Every page of the shop is behind sign-in** except `/login`, `/privacy`, `/terms` and `/returns`. That is the
  owner's choice for now ([open questions](01-product-requirements.md#open-questions)).
- **Stock** is taken in one Sanity transaction with a `stockHold.<order id>` record. Do not change stock without it,
  or the sweeper cannot put things right after a crash.

## Done means

- [ ] `npm run lint`, `npm run build`, `npm run studio:build`, `npm run test:passwords` and `npm run test:fit` pass
- [ ] API changes tested with `npm run test:api` on a throwaway database
- [ ] Database changes are a migration, tested on a throwaway database first
- [ ] New screens: the axe checker finds nothing at 1280 px and 375 px, and everything works with a keyboard
- [ ] No secret, personal data or backup in the diff (`git diff --staged` read through before committing)
- [ ] The documents in `docs/` and their `.drawio` drawings still match the code
- [ ] Commits explain why in plain words. Nothing is pushed without the owner's approval

## How the documents are written

Plain, everyday English, short sentences, active voice. Say what happens and what to do, not how clever the code is.
Each document starts with a link back to the [index](README.md) and the date it was checked against the code. When a
flow changes, change its Markdown page and its `.drawio` drawing together.
