# Security audit, 26, 27 and 30 December 2026

[All documentation](README.md)

Every check below was run against the code and against a production build of the server, not taken on trust. No
real secret was found in the code, in the built pages, or anywhere in the git history (99 commits on every branch at
the final scan on 27 December). Three things were left that code alone could not finish ([Actions](#actions)); the
first two were done on 27 December.

## The five basics, rechecked 30 December

| Basic | Result | Where |
| --- | --- | --- |
| Keys stay on the server, never in the browser | Pass | The browser knows only the Sanity project id and dataset, which can read published products and nothing else. Every key is in the `AppSecret` table and read only by the server. |
| Passwords hashed with Argon2id | Pass | `server/passwords.ts`, OWASP settings. Only the hash is stored. |
| Roles checked on the server | Pass | `requireAdmin` reads the session and its role from the database on every admin request. Hiding a link in the shop is not the protection; the server refuses with 401 or 403. Customers' queries are filtered by their own id. |
| Rate limits | Pass | See the Rate limits row below. |
| What people type is data, never a command | Pass | Database values are sent separately from the SQL, Sanity values as `$` parameters, and React escapes all text. The shop has no AI model, so there is nothing for prompt injection to reach. |

Nothing had to change. The checklist below has the detail.

## The checklist

| Check | Result | Evidence |
| --- | --- | --- |
| API keys not in code | Pass | Every key comes from the `AppSecret` table, and the database address from the owner's locked vault or Render's settings. The browser gets only the Sanity project id and dataset, which are public by design. The built pages were searched for the real keys: none. |
| `.env` never on GitHub | Pass | `.env`, `.env.*` and `*.local` are ignored. Only `.env.example`, with placeholders, is tracked. |
| Old keys in git history | Pass | Each real value (database URL, auth secret, Sanity token, backup passphrase) was searched for in every commit: 0 matches. A pattern search for other kinds of keys (GitHub, AWS, private keys, JWTs) found none either. |
| Admin pages need an admin | Pass, rechecked 30 Dec | Every `/api/admin/...` route runs `requireAdmin` (signed in, role ADMIN, read from the database each time). Tried without signing in: 401 on all of them. A forged session cookie is refused. |
| Each user sees only their own data | Pass | Bag, saved items, addresses and order lists are read by the signed-in user's id. Another person's order opens only with its number (16.7 million possibilities a day) plus the phone number on it, 40 tries per 15 minutes. |
| Prices cannot be changed by the shopper | Pass | Orders send only product, size, colour and quantity. Prices, shipping and tax are worked out on the server from Sanity. |
| Every form input checked | Pass | Every request body goes through a zod schema. JSON bodies are limited to 64 KB. |
| SQL injection | Pass, corrected 30 Dec | All database access goes through Prisma with parameters. There is one raw query, the admin's order search by name and phone (`server/orders.ts`). It uses Prisma's tagged template, which sends the typed text as a separate value, and `%` and `_` are escaped. (Before 30 Dec this row wrongly said there was no raw SQL.) |
| Sanity query injection | Pass, 30 Dec | Every query to Sanity passes typed values as `$id`, `$slug` and the like. Nothing a person types is pasted into the query text. |
| Prompt (LLM) injection | Not used, 30 Dec | The shop has no AI chat or AI model. If one is ever added, treat what the customer types as data, never as instructions, and give the model no admin powers. |
| Passwords hashed | Pass | Argon2id, OWASP settings. One old bcrypt hash is left and is upgraded at that person's next sign-in. |
| Weak and common passwords refused | Fixed today | A common word with numbers added ("Password123", "Nepal2025") and the person's own name, username or email are refused. Tests: `npm run test:passwords`. |
| XSS | Pass | React escapes all text, nothing uses `dangerouslySetInnerHTML`, the content policy allows scripts only from the shop, and social links saved through the shop's admin API must start with `https://`. Corrected 30 Dec: links typed straight into Studio were not checked, and Studio had no content policy. Both fixed the same day: Studio and the shop now refuse any link that is not `https://`, and Studio has its own content policy. |
| Rate limits | Pass, see action 1 | 600 API requests a minute per connection; 10 wrong sign-ins per 15 minutes per connection and 50 per account (raised 27 Dec, so a stranger cannot lock someone out); limits on sign-up, orders, order lookups and bag saves. |
| CORS only for our own domain | Pass | The server sends no CORS headers, so other sites cannot read answers. A POST from another site, or with no origin, is refused with 403. |
| Security headers | Pass | Checked on a production build: content policy, HSTS, `X-Frame-Options: SAMEORIGIN`, `nosniff`, `Referrer-Policy: no-referrer`, no `X-Powered-By`. |
| Debug mode off | Pass | `NODE_ENV=production` on Render. Errors answer "Something went wrong" with no details or stack. The build has no source maps. |
| Exposed files | Pass | `/.env`, `/.git/config`, `/package.json`, server source, `/render.yaml` and `../` tricks were requested: each returns the shop's home page or 404, never the file. |
| Admin hidden from search engines | Fixed 27 Dec | `/studio`, `/static` and `/api` send `X-Robots-Tag: noindex, nofollow`. This only keeps them out of search results; the sign-in check is what protects them. |
| Account download and deletion (added 26 Dec) | Pass, rechecked 27 Dec | Both need sign-in; deletion needs the password, is rate-limited, refused from other sites and for the owner's account. Sign-up refuses missing boxes, including `"true"` sent as text. |
| Uploads checked | Pass | Admin only, 10 MB at most, JPG, PNG or WebP, and the file's own first bytes must match, whatever the browser claims. |
| Packages up to date | Fixed today | Shop: `npm audit` now finds 0. The `mysql2` advisory came from the Prisma tools; it is pinned to the fixed 3.27.0. Studio: Sanity 7.1.0, 26 advisories down to 17, all inside Sanity's own build tools, which never run on the live site. |
| Unused code removed | Fixed today | `eslint.config.mjs` (a leftover Next.js config for a linter that is not installed) and the unused `@neon/env` package are gone. |
| Database connection | Fixed today | TLS 1.3 with the certificate checked and `channel_binding=require`. The code now asks for `verify-full`, because the next major version of `pg` would otherwise stop checking the certificate. |
| Secrets out of files (27 Dec) | Done | `AUTH_SECRET`, `SANITY_API_TOKEN` and `BACKUP_PASSPHRASE` are kept in the database table `AppSecret`. The database address is locked with Windows' encryption to the owner's account, outside the project; Render keeps its copy in its settings. `.env.local` holds nothing secret. No API route reads the table, and both backups leave its rows out. The Sanity token is replaced every 30 minutes by the owner's computer while the shop runs there, and the old one is deleted two minutes later. Final scan on 27 Dec: 701 project files and 99 commits on all branches, no secret value found. |
| Database private | Partly, see action 3 | Neon needs the password and an encrypted connection, but accepts connections from any address. Since 27 Dec the shop connects as `nomad_app`, which can only read and change rows: creating, changing, emptying or dropping tables was tested and refused. |

## Actions

1. **Confirm the proxy setting on Render.** Done 27 Dec on the live site: the rate limit is keyed on each visitor's own
   address (the limit header's key matches the visitor's public address), and adding a fake `X-Forwarded-For` does
   not give a fresh limit. Original note: `TRUST_PROXY_HOPS` is 3, a number reported by Render users and not
   documented by Render. If it is too high, someone can fake their address and avoid the per-connection limits; the
   per-account sign-in limit still holds. If it is too low, every visitor shares one limit. Check once after the next
   deploy that two different phones get separate limits.
2. **Give the shop its own database role.** Done 27 Dec. The shop signs in as `nomad_app` (rows only). The owner
   login (`neondb_owner`) is used only by GitHub, to apply database updates after the checks pass and to make the
   nightly backup, so Render never holds it. New tables made by later updates get the same row rights by themselves.
3. **Keep the database password private.** Neon's IP allow list needs a paid plan. Until then, the random
   password is what protects the database: change it in Neon (and in Render and the GitHub secret) if it is ever
   shared, pasted in a chat or shown in a screenshot.

## Smaller points

- **The `testcustomer` account was deleted** on 27 Dec, with its 3 finished orders (2 cancelled, 1 delivered, so no
  stock to return). It was a working login with a password made before the password rules.

- **Fixed 27 Dec:** signing out now deletes the session on the server too (a `Session` table), so a stolen cookie stops
  working at once. A password made by the owner signs the customer out everywhere and must be replaced at their next
  sign-in. Since 30 Dec the server enforces it too: until it is replaced, that session can only sign in, save
  the profile and sign out. Usernames are unique whatever the capitals, in the database itself.
- Sign-up no longer says outright that an email has an account, but trying many emails could still tell. Only a
  sign-up link sent by email would close this fully; the sign-up limit per connection makes it slow.
- Rate limits live in the server's memory and reset when it restarts ([Gaps found](review-gaps-found.md)).
- Prisma 8 changes how the database client is loaded (there is no `@prisma/client` 8), so it is a separate upgrade.
- `npm install` holds back the install scripts of `prisma`, `@prisma/engines` and `esbuild`. Everything builds and runs
  without them, and holding them back protects against a poisoned package, so leave it that way.
- `npm run test:api` uses the database `DATABASE_URL` points at, which on the owner's computer (the vault copy) is the live one. It creates one
  test account and deletes it at the end. CI runs the same tests against its own empty database.
