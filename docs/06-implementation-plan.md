# 6. Implementation plan

[All documentation](README.md) · Previous: [5. Backend schema](05-backend-schema.md) · Drawing: [06-implementation-plan.drawio](06-implementation-plan.drawio)

What is done, what is waiting, and the order to do the rest. Steps marked **owner** need the shop owner, because
they publish something, change the live database, or are business decisions. Size: S = under an hour, M = a day,
L = several days.

## Where things stand (26 December 2026)

| Where | What is in it |
| --- | --- |
| GitHub `main`, live on Render | Shop, accounts, orders, wallets, Studio as the admin, Argon2id, paging, skeletons, local backups, API tests |
| Branch `size-finder-and-motion`, 3 commits, not pushed | Size finder and try-on, press-and-hold confirms, nightly encrypted backup on GitHub, CI checks before every deploy, the diagram docs; and in the third commit: security pass (patched `mysql2`, Sanity 7.1, checked database certificate, stronger passwords); privacy policy, terms, returns page; sign-up agreement boxes; download my data; delete my account; business details; self-hosted fonts; accessibility fixes; licence file; these six documents |

Checked before writing this: build, typecheck, lint, the unit tests, 17 account tests on a throwaway database,
the axe checker on every page at desktop and phone width, keyboard-only use, and `npm audit` (0 in the shop).

## Step 1. Go live

| # | Step | Who | Size |
| --- | --- | --- | --- |
| 1.1 | Review the branch (done: committed 26 December) | owner | S |
| 1.2 | Fill in Studio → Website content: **registered business name, business address, PAN/VAT number, email, returns and exchanges**. The policy pages show these. | owner | S |
| 1.3 | Merge the branch into `main` and push. CI runs; Render builds, applies any new migration as its last step, then switches over only if the health check passes. | owner approves the push | S |
| 1.4 | On Render: confirm Settings → Auto-Deploy is "After CI checks pass" if the service was not made from `render.yaml`. Node 24 now comes from `package.json`. | owner | S |
| 1.5 | Add the GitHub secrets `DATABASE_URL` and `BACKUP_PASSPHRASE`, run the backup workflow once, and keep a copy of the passphrase somewhere safe: without it the backups cannot be opened. | owner | S |
| 1.6 | After the deploy: sign up a test account (both boxes), download its data, delete it; check two phones get separate rate limits. | owner or developer | S |

The new migration (`termsAcceptedAt`, `termsVersion`) was applied to the live database on 26 December 2026, so
sign-up and "Download my data" already work on this computer. In 1.3 Render finds nothing left to apply.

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
| 3.1 | A database role for the server that can only read and write the shop's tables; migrations keep the owner role | owner approves (live database) | M |
| 3.2 | ~~Cancel sessions on sign-out~~ Done 27 Dec: a `Session` table, checked on every request | developer, migration | M |
| 3.3 | Point `npm run test:api` at a Neon branch, so tests never touch live data | developer | S |
| 3.4 | Prisma 8 and Helmet 9, together, with a full test run | developer | M |
| 3.5 | Accept Neon's, Render's and Sanity's data-processing terms in their dashboards, and keep a copy | owner | S |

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

- [ ] `npm run lint`, `npm run build`, `npm run test:passwords`, `npm run test:fit` pass
- [ ] Database changes tested on a throwaway database first, as a migration
- [ ] The axe checker finds nothing at 1280 px and 375 px; the page works with a keyboard alone
- [ ] New personal data is in [5. Backend schema](05-backend-schema.md) and the privacy policy
- [ ] A new package or outside service is checked against the rules in [2. Technical requirements](02-technical-requirements.md)
- [ ] The flow page and these documents still match the code
