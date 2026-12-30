# NOMAD Nepal

Online clothing shop for Nepal. React storefront, Sanity for products and website text, PostgreSQL for accounts and orders.

| What | Where it is kept |
| --- | --- |
| Items, prices, photos, stock, website text | Sanity project `mivmcb1n`, dataset `production` |
| Accounts, addresses, orders | PostgreSQL (Neon free tier) |

## Running the shop (owner)

Live at **https://nomad-nepal-store.onrender.com**. The shop opens on the sign-in page, for customers and admins alike. An admin account goes straight to Studio; a customer account goes to the shop.

**One place for everything: Sanity Studio**, at `/studio`. It has three tabs:

- **Today**: the first page. What needs you (new orders, password requests, sold-out and low items, missing website details, unpublished changes, hidden items), each with the button that deals with it, and every item's stock.
- **Items and website**: items, stock, categories, photos and website texts.
- **Orders and customers**: orders and customers. They are kept in the shop's private database, because anyone can read what is in this Sanity dataset. So this tab asks for the shop owner's sign-in, about once a week. Press an item's name in an order to open that item.

Opening `/admin` in the shop sends you to Studio.

Customers cannot open Studio. Studio's address sends anyone who is not signed in to the shop as the owner to the sign-in page, and Sanity then asks for its own sign-in.

### The Orders and customers tab

- **Orders**: new orders arrive under New, and a red number shows on the menu whichever page you are on. Confirm, then mark delivered. Delivered and cancelled orders have their own tabs. You can also cancel an order, and delete one once it is cancelled.
- **Customers**: everyone with an account. When someone presses "Forgot your password?" on the sign-in page, a number appears beside Customers. Press **New password** next to their name, then **Send on WhatsApp**. Only send it to the number on the account, even if someone asks from another number. You see the password once, the old one stops working, the customer is signed out everywhere, and they choose their own password when they next sign in.

Good to know:

- **No stock number means sold out.** A new item cannot be bought until you enter how many you have.
- To start a new section, open **Products** in Items and website and press **+**. It shows in the shop once it has an item. A section with items cannot be removed until they are moved or deleted.
- Cancelling an order puts its stock back. Only cancelled orders can be deleted; delivered ones stay as sales records.
- If Sanity is not answering when you cancel, the stock goes back on its own within a few minutes.
- For eSewa and Khalti, add **your own QR code**: open it in the wallet app, take a screenshot, and upload it in Studio under Website content, **eSewa QR code** or **Khalti QR code**. The shop reads the code and shows customers the same one. Until then customers only see your number. The wallets refuse QR codes that other websites make.
- Customers pay you directly and write the order number in the remarks. **The shop cannot see your wallet**, so check that the money arrived, then press **Mark as paid** on the order.

- Clothes need **at least 2 sizes**. Bags, accessories and sections you added can be one size.
- Each colour has its own photo and its own stock. Shoppers see the photo of the colour they pick.

### Using Sanity Studio

To put an item in stock:

1. Open the item and tick the sizes under **Sizes you sell**.
2. Under **Colours, photos and stock**, open a colour or add one. Older items show a **Set up colour and stock** button first.
3. Add the photo of the item in that colour, and type how many you have of each size.
4. Press **Publish**. It will not publish while a size or a colour photo is missing.

To change the categories, open **Products**: **+** at the top adds one, the pencil renames it (on its items too), and the bin removes it. A category that items still use cannot be removed. The list saves straight away. Inside an item you only choose a category. **Search words** are extra words buyers can find the item by.

Changes show in the shop after **Publish**. Orders placed while you are editing are taken off your unpublished numbers too, so publishing does not undo them.

## How customers order

1. Sign in, or create an account. Nothing else in the shop opens without one, and the server refuses orders without one.
2. Tap + on an item and pick a size (or open the item), then Order now.
3. The first time, choose the district and type the street. Name and mobile come from the account. After that the address is remembered and there is nothing to type.
4. Cash on delivery is chosen by default.
5. They can cancel from the order page until the shop confirms. `/track` also finds an order by order number plus mobile number, which covers orders placed before accounts were required.

Delivery is Rs. 150 in Kathmandu Valley, Rs. 250 elsewhere, and free from Rs. 5,000. 13% VAT is added at checkout.

## Setup (developer)

Needs Node.js 24 and a PostgreSQL database. AI coding assistants: read [docs/ai-agents.md](docs/ai-agents.md) first.

```sh
npm install
npm install --prefix studio
```

Copy `.env.example` to `.env.local` for the settings that are not secret, then set:

- `DATABASE_URL`: your Neon connection string, with `npm run vault -- set DATABASE_URL` (not in the file). For the live database use the limited `nomad_app` login (it can read and change rows, not tables). The owner login goes only in the GitHub secret `DATABASE_URL`, which applies database updates and makes backups.
**No secret is kept in any project file.** `DATABASE_URL` is the only one kept outside the database, because it is
the key that opens it. On the owner's computer it is locked with Windows' own encryption (DPAPI) to the owner's Windows
account, in `%APPDATA%\NOMAD\vault`, outside the project folder: `npm run vault -- set DATABASE_URL` stores it
(paste when asked), `npm run vault -- check DATABASE_URL` checks it. A copy of that file is useless on any other
computer or account. On Render it is in the service's Environment settings.

Everything else is kept in the database table `AppSecret` and read when needed (`server/secrets.ts`), on this computer
and on Render alike: `AUTH_SECRET`, `SANITY_API_TOKEN`, and `BACKUP_PASSPHRASE` (used only by `npm run db:backup:get`).
A value set in the environment is used first, which is how the GitHub checks run. `.env.local` keeps only settings
that are not secret.

- `AUTH_SECRET`: 32+ random characters that sign the sign-in cookie. Make one with
  `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` and save it as the `AUTH_SECRET` row.
- `SANITY_API_TOKEN`: a Sanity Editor token. **Without it, orders and the admin Items and Website pages do not work.**
  On your own computer this is automatic: `npm run dev` first checks the token saved in the database, and if it is
  missing or refused, makes a new Editor token labelled "NOMAD local dev" and saves it there (run
  `npm run sanity:token` to do only this). While the shop runs on this computer, it **replaces the token with a fresh
  one every 30 minutes** (`SANITY_TOKEN_ROTATE_MINUTES`, at least 5) and deletes the old one two minutes later, so a
  token is only ever good for about half an hour. It also checks every ten minutes and renews at once if Sanity
  refuses the token. It needs the Sanity CLI to be logged in once: `cd studio && npx sanity login`. Only this computer
  makes tokens, because only it has your Sanity login. The live server never makes them: when Sanity refuses its
  token, it reads the newest one from the database and does the same work again, so a customer never notices.

The `AppSecret` rows are left out of both backups, so keep a copy of `BACKUP_PASSPHRASE` in a password manager too:
GitHub also has it, but nobody can read a GitHub secret back. Never commit any of these or give them a `VITE_` prefix.

```sh
npm run db:generate
npm run db:deploy   # only for your own test database: the live one is updated by GitHub
npm run dev
```

The shop runs at `http://localhost:5173` and the API on port 3001. Register in the shop, then make yourself admin:

```sh
npm run admin:promote -- your@email.com
```

| Command | Does |
| --- | --- |
| `npm run dev` | Shop and API |
| `npm run dev:all` | Shop, API and Sanity Studio together |
| `npm run studio:dev` | Sanity Studio at `http://localhost:3333/studio` |
| `npm run vault -- set\|check\|remove DATABASE_URL` | Lock the database address to your Windows account |
| `npm run build` | Type-check and build the shop and API |
| `npm run lint` | Lint |
| `npm run db:migrate` | Create a migration after changing `prisma/schema.prisma` |

## Changing things in the code

| To change | Edit |
| --- | --- |
| Section order and the starting sections | `SECTIONS` in `src/lib/sections.ts` and `productGroups` in `server/catalog.ts`. Day to day, sections are added in Studio, Products (Sanity document `shopCategories`) |
| Sizes offered in Studio | `productSizes` in `studio/schemas/options.ts` |
| Minimum number of sizes | `MIN_SIZES` in `studio/schemas/options.ts` and `server/catalog.ts` |
| Delivery prices and VAT | `shared/pricing.ts`. The checkout page and the server both read it, so what shoppers see is what they are charged |
| Colours and fonts | `@theme` in `src/index.css` |
| Page layout | `src/App.css`, `src/pages/admin/admin.css` |
| Studio's look and first page | `studio/theme.ts`, `studio/components/Today.tsx`, `studio/components/Brand.tsx` |
| Pages and addresses | `src/App.tsx`, `src/pages/` |
| Order rules | `server/orders.ts`; stock in `server/inventory.ts`; the minute-by-minute stock check in `server/stockSweeper.ts` |

**Add a website text:** add the field to `src/sanity/settings.ts` (type and query), the settings list in `server/catalog.ts`, and `studio/schemas/siteSettings.ts` (the older form in `src/pages/admin/AdminWebsite.tsx` is no longer linked from anywhere). Then use `settings.yourField` in a page.

## Accounts and security

- Passwords are hashed with Argon2id (`server/passwords.ts`). Older bcrypt hashes are replaced the next time that person signs in. Only the hash is stored. Signing in hashes what was typed and compares it, so the password can never be read back.
- People sign in with their username or email. Capitals do not matter, and the database keeps usernames unique whatever the capitals.
- A forgotten customer password is replaced in Studio, Orders and customers, Customers (`server/customers.ts`). Admin accounts cannot be reset from the website: make a new account in the shop and run `npm run admin:promote` with its email.
- The session is a seven-day HTTP-only cookie, Secure in production, and each one is also a row in the `Session` table. Signing out deletes the row, so a copied cookie stops working at once. Changing the password signs out every other device. Admin rights are checked in the database on every admin request.
- The server works out prices, totals and stock itself and ignores any sent by the browser.
- Sign-in, ordering and order lookup are rate limited.

Deploying: see `DEPLOY_CHECKLIST.md`.

## Backups and bad updates

**Backups.** Two kinds, both outside the code:

- Every night GitHub copies the whole database, restores the copy into an empty database to prove it works, locks it with `BACKUP_PASSPHRASE` and keeps it for 30 days (`.github/workflows/backup.yml`). This runs even when your computer is off. It needs the repository secrets `DATABASE_URL` and `BACKUP_PASSPHRASE`. Keep a copy of the passphrase somewhere safe, such as a password manager: without it the backups cannot be opened.
- `npm run db:backup:get` downloads the newest one into `Documents/NOMAD backups` and unlocks it.
- `npm run dev` also saves a readable copy there once a day (`scripts/backup.ts`, newest 14 kept), and `npm run db:backup` makes one at any time.
- To restore, make an empty database (in Neon, a new branch) and run `pg_restore --no-owner --no-privileges -d "<its connection string>" nomad-YYYY-MM-DD.dump`.
- Neon can also restore the database to a moment in the recent past from its own history.

**Bad updates.** Three layers stop a broken update reaching customers:

1. Every push runs `.github/workflows/ci.yml`: build, update an empty database, start the built shop and run the API tests. Render deploys only when it passes (`autoDeployTrigger: checksPass`). If the Render service was not made from `render.yaml`, set Settings, Auto-Deploy, to *After CI Checks Pass* by hand.
2. Render moves visitors to a new version only after `/api/health` answers, and the server answers only once it reaches the database. A version that cannot start is dropped and the old one keeps running.
3. If a bad version still gets through, open the service in Render, Deploys, and press *Rollback* next to the last good one. A rollback turns automatic deploys off: turn them back on in Settings once the fix is pushed.
