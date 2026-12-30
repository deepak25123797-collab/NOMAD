# 6. Implementation plan

[All documentation](README.md) · Previous: [5. Backend schema](05-backend-schema.md) · Drawing: [06-implementation-plan.drawio](06-implementation-plan.drawio)

What is done, what is waiting, and the order to do the rest. Steps marked **owner** need the shop owner, because
they publish something, change the live database, or are business decisions. Size: S = under an hour, M = a day,
L = several days.

## Where things stand (30 December 2026)

Everything is on GitHub's `main` branch and live on Render at **https://nomad-nepal-store.onrender.com**: the shop,
accounts, orders, wallets, the size finder and try-on, the policy pages, Download my data and Delete my account,
Studio as the only admin, the nightly encrypted backup, and the checks that run before every deploy.

Done on 27 December:

- **Live on Render** (Singapore, free plan), deployed only after GitHub's checks pass. Health, pages, sign-in refusals,
  security headers and hidden files were checked on the live address.
- **Limited database login.** The shop signs in as `nomad_app` (rows only). The owner login is only a GitHub secret.
- **Database updates from GitHub.** The `update-live-database` job applies migrations after the checks pass, on `main` only.
- **No secret in any file.** `AUTH_SECRET`, the Sanity token and the backup passphrase are in the `AppSecret` table;
  `DATABASE_URL` is locked to the owner's Windows account. A scan of 701 files and 99 commits found no secret value.
- **Sanity token every 30 minutes,** made only on the owner's computer; old ones deleted two minutes later.
- **Rate limits checked on Render:** each visitor gets their own limit, and a faked address does not reset it.
- **Sanity CORS** allows the Render address and the owner's local Studio.
- **First nightly backup** ran and restored: 2 accounts, 5 orders.
- **Studio's new look:** the shop's colours and font, the plate logo on the
  sign-in screen, and a **Today** page with what needs the owner and every item's stock.

Done on 30 December (pushed to GitHub the same day):

- **Security basics rechecked:** keys only on the server, Argon2id passwords, roles checked on the server, rate limits,
  and typed text never run as a command. All five pass; the audit's wrong "no raw SQL" line was corrected. The built
  browser files hold no secret value.
- **Admin warning corrected:** a refused Sanity token now tells the owner to run `npm run sanity:token`, never to
  paste a token into Render.
- **A threat model** ([draft](threat-model.md)) for the owner to check, and [Cloudflare's security audit](review-cloudflare-audit.md):
  51 read-only agents, no critical or high finding, 1 medium and 13 low (steps 3.9 and 3.10).
- **Design rules applied:** every shop photo at 4:5, two corner sizes only (`--radius`, `--radius-panel`), spacing on
  a 2 and 4 px grid, no decorative gradient, a short press answer on every button, and the page shrinks above the
  phone keyboard.
- **Three transitions:** a product card's photo grows into the product page, link underlines draw themselves, and a
  wrong sign-in shakes its message once.
- **Security fixes (steps 3.6 to 3.8, and audit findings 1 and 13):** a password is saved only if it is unchanged
  since it was checked, so a reset can no longer be undone by a profile save or a sign-in at the same moment; the
  server, not only the shop's pages, holds an owner-made password to the account page; Studio and the shop accept
  only `https://` social links; Studio has its own content policy.

## Step 1. Go live (live since 27 December; three owner steps left)

| # | Step | Who | Status |
| --- | --- | --- | --- |
| 1.1 | Review and merge the branch into `main` | owner | Done |
| 1.2 | Fill in Studio → Website content: **registered business name, business address, PAN/VAT number, email, returns and exchanges, eSewa and Khalti QR pictures**. Today lists whichever are missing. | owner | Waiting |
| 1.3 | Push `main`; checks, database update, Render deploy | owner approves the push | Done |
| 1.4 | Render made from `render.yaml`, Auto-Deploy after checks pass | owner | Done |
| 1.5 | GitHub secrets `DATABASE_URL` (owner login) and `BACKUP_PASSPHRASE`; first backup run; passphrase kept safe | owner | Done; keep the passphrase in a password manager |
| 1.6 | On the live site: sign up a test account (both boxes), place and cancel a test order, download its data, delete it | owner, or a developer with approval | Waiting |
| 1.7 | Add stock and photos for every item in Studio | owner | Waiting |

## Step 2. Owner decisions

From [Product requirements → Open questions](01-product-requirements.md#open-questions):

1. Browse without an account, or keep sign-in first.
2. Returns policy wording (step 1.2).
3. VAT: confirm registration; ask an accountant whether listed prices must include VAT.
4. How many years orders are kept; then write the number into the privacy policy.
5. Whether to add a Shipped step.

## Step 3. Security and privacy follow-ups

From the [security audit](review-security-audit.md):

| # | Step | Who | Size |
| --- | --- | --- | --- |
| 3.1 | ~~A database role for the server that can only read and write the shop's tables~~ Done 27 Dec: `nomad_app`; migrations use the owner login from GitHub | owner approves (live database) | M |
| 3.2 | ~~Cancel sessions on sign-out~~ Done 27 Dec: a `Session` table, checked on every request | developer, migration | M |
| 3.3 | Point `npm run test:api` at a Neon branch by default, so tests on the owner's computer never touch live data (CI already uses its own empty database) | developer | S |
| 3.4 | Prisma 8 and Helmet 9, together, with a full test run | developer | M |
| 3.5 | Accept Neon's, Render's and Sanity's data-processing terms in their dashboards, and keep a copy | owner | S |
| 3.6 | ~~Make the server refuse other requests from a session whose password the owner made, until it is replaced~~ Done 30 Dec | developer | S |
| 3.7 | ~~Check in Studio too that social links start with `https://`~~ Done 30 Dec | developer | S |
| 3.8 | ~~A content policy for `/studio`, as strict as Sanity Studio allows~~ Done 30 Dec | developer | S |
| 3.9 | Fix the [Cloudflare audit](review-cloudflare-audit.md) findings: the medium one and finding 13 are done; next the backup ages (3, 4) and the privacy promise for the forgotten-password time, then the rest | developer | M |
| 3.10 | Check the four facts in the Cloudflare audit: Render proxy count, `channel_binding=require` in the GitHub secret, approval for outside pull requests, Sanity CORS | owner | S |

## Step 4. Product gaps

From [Gaps found](review-gaps-found.md):

| # | Step | Size |
| --- | --- | --- |
| 4.1 | "Shipped" button for the owner | S |
| 4.2 | eSewa and Khalti merchant APIs, so payments mark themselves paid | L |
| 4.3 | ~~A nightly check that Sanity stock matches the orders~~ Done 27 Dec, better: a stock record per order and a check every minute | M |
| 4.4 | A load test on Render before a big sale | M |

## Step 5. Proposed: mobile navigation

The navigation ideas raised on 26 December (a header that shrinks on scroll, a floating tab bar, search by the
thumb, press-and-hold shortcuts). Build first as a hidden demo page, like the size-finder demo, choose a set that
fits together, then apply it. Rules from the [design brief](04-design-brief.md) apply: keyboard use, visible focus,
no motion for people who turn it off. Size: M.

## Every change: done means

- [ ] `npm run lint`, `npm run build`, `npm run studio:build`, `npm run test:passwords`, `npm run test:fit` pass
- [ ] Database changes tested on a throwaway database first, as a migration
- [ ] The axe checker finds nothing at 1280 px and 375 px; the page works with a keyboard alone
- [ ] New personal data is in [5. Backend schema](05-backend-schema.md) and the privacy policy
- [ ] A new package or outside service is checked against the rules in [2. Technical requirements](02-technical-requirements.md)
- [ ] No secret in any file or commit ([Guide for AI coding agents](ai-agents.md) has the full rules)
- [ ] The flow page and these documents still match the code
