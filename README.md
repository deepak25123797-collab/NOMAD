# NOMAD Nepal

React + Vite storefront with a PostgreSQL-backed account API. Checkout requires a profile and saved Nepal delivery address before payment methods are shown.

The storefront page components live in `src/pages/` (`HomePage.tsx`, `StoryPage.tsx`, and `ContactPage.tsx`); shared navigation, catalog, and checkout UI are in `src/App.tsx`. Product content is managed in the separate Sanity project **NOMAD Clothing** (`mivmcb1n`) in the NOMAD organization (`osfkptala`), not in Flatter.

## Sanity content management

The standalone Studio lives in `studio/`. Sanity editors sign in there to manage product names, prices, categories, stories, photos, colours, sizes, arrival visibility, and shop availability. Each colour has **Stock by size** rows: add a row for every size (use `One size` for one-size products) and set its available quantity. The storefront displays unavailable sizes and out-of-stock products; a confirmed order atomically decrements the matching colour/size quantity in Sanity. Keep stock rows up to date when changing a product's sizes or colours. Existing products without stock rows are treated as out of stock until an editor adds their quantities. The Studio also manages editable website copy and images, including the story and shop headings. Product categories and filters are derived from published Sanity products. The landing page is `/`, and `/shop` shows all active products; `/new-arrivals` shows active products marked as new.

The application admin dashboard at `/admin` is for customer orders only. Product and website-content editing belongs to Sanity editors, who can open `/studio` directly and sign in with their Sanity account. Sanity authentication and project roles control editing; the store username/password does not authenticate with Sanity. Add only trusted editors to the NOMAD Sanity project, and assign the least-privileged Sanity role they need.

Install dependencies in both the storefront and Studio, then start the Studio:

```sh
npm install
npm install --prefix studio
npm run studio:dev
```

Open the Studio URL shown in the terminal (normally `http://localhost:3333/studio`) and sign in with your Sanity account. Start the storefront and API with `npm run dev`. Public product reads use the public `production` dataset. The API needs a server-only Sanity API token with read and write access to decrement inventory on orders; set `SANITY_API_TOKEN` in `.env.local` and in the production API environment. Never expose this token through a `VITE_` variable, source control, or client code. If Sanity prompts for CORS configuration, add your storefront origin (for local development, `http://localhost:5173`) with credentials disabled.

The storefront is configured for Sanity project `mivmcb1n` and dataset `production`. These can be overridden with `VITE_SANITY_PROJECT_ID` and `VITE_SANITY_DATASET` in `.env.local`.

## Requirements

- Node.js 20+
- PostgreSQL (local or hosted, such as Neon) for customer accounts and delivery addresses
- Sanity account for product content management

## Local setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to your PostgreSQL connection string. Generate a private session secret with at least 32 characters for `AUTH_SECRET` (for example, `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`). The API loads `.env.local` and Prisma CLI reads `.env`; never put either value in a `VITE_` variable or commit real credentials.

3. Generate the Prisma client and apply the database migration:

   ```sh
   npm run db:generate
   npm run db:migrate
   ```

4. Start the Vite website and account API together:

   ```sh
   npm run dev
   ```

   Vite runs on `http://localhost:5173` and proxies `/api` requests to the API on port `3001`.

5. Build and type-check the frontend and API:

   ```sh
   npm run build
   ```

If sign-in shows that the account service is unavailable, check that PostgreSQL is reachable, `.env.local` contains a valid `DATABASE_URL` and `AUTH_SECRET`, the migration completed, and both dev processes are running. A login attempt cannot succeed until an account has first been registered.

## Zero-cost deployment

- `render.yaml` uses Render's free web-service tier. It builds the storefront, API, and Sanity Studio, applies database migrations before deploy, and serves everything from one HTTPS origin.
- The blueprint does not create a paid database. Create a Neon PostgreSQL project on its free tier, copy the pooled connection string, and set `DATABASE_URL` in the Render dashboard. Keep `sslmode=require` in the connection string.
- Render generates `AUTH_SECRET`. Set `APP_ORIGIN` automatically from the service host when deploying the blueprint.
- Free Render services can sleep after inactivity, and the free database and CMS usage limits must remain within the provider's current free-tier limits.
- After deploy, add the Render URL to Sanity CORS and register the admin account on the deployed site. Use the Render service Shell to run `npm run admin:promote -- <registered-email>`; do not put account passwords in source code or deployment configuration.
- Customers and admins use the same external PostgreSQL database from every device. The Sanity Studio is available to authorized editors at `/studio`; Sanity's free product tier is used for content.

See `DEPLOY_CHECKLIST.md` for the deployment sequence.

## Accounts and password security

- The storefront requires sign-in or account creation before browsing, and checks the existing server session on page load through `/api/auth/me`.
- Registration and sign-in happen on the server at `/api/auth/register` and `/api/auth/login`.
- Registration asks users to confirm their password; the browser checks that both entries match before sending the password once to the API.
- Registration validates inputs on the server and stores full name, unique username, normalized email, phone, and role in PostgreSQL. Passwords are hashed once with bcrypt cost 12 and only `passwordHash` is stored; the original password cannot be decoded or recovered.
- Sign-in uses the exact username and password. Username matching is case-sensitive, and letters entered in the wrong case are rejected. The server loads the stored hash and verifies the submitted password with `bcrypt.compare`; passwords are not decrypted because bcrypt is a one-way password hash. When the email is not found, the API performs a dummy bcrypt comparison and returns the same `Invalid email or password` response.
- The browser never receives the password hash or password. Neon PostgreSQL provides the free hosted database used for account and address storage. Successful authentication creates a seven-day, HTTP-only, SameSite=Lax session cookie; it is marked Secure in production.
- Sign-in requests are rate limited. API payloads are validated with Zod, and mutations reject unexpected request origins.
- Delivery addresses are associated with the authenticated account and saved in PostgreSQL.
- Signed-in shoppers can open the person icon in the storefront header to edit their name, username, email, phone, and optionally password. Every profile update requires the current password; password changes are bcrypt-hashed, and the session is refreshed after a successful update.

For production, deploy the API behind the same site origin (or a reverse proxy for `/api`) so the HTTP-only session cookie remains same-site. Set `APP_ORIGIN` to the exact storefront origin, configure HTTPS, and set `NODE_ENV=production`. Run `npm run db:deploy` as the deployment migration step.

## Admin dashboard

- Sign in with an administrator account and open `/admin` to review customer orders. The application admin has no account-management or product-editing controls.
- New orders appear in **Customer orders** with the order number, customer contact details, delivery address, item names/options/quantities, amount breakdown, chosen payment method, and current payment/order status. Use **Refresh orders** to fetch the latest submissions.
- Orders are created only by the authenticated `/api/orders` endpoint. It verifies active products, prices, variant options, and stock from Sanity, calculates subtotal/shipping/VAT on the server, atomically decrements the selected size/colour stock, and saves item and address snapshots to PostgreSQL. Browser-sent product prices and totals are ignored.
- The current Khalti/eSewa selection is recorded as **UNPAID** until server-side gateway initiation and callback verification are integrated. Cash on Delivery is recorded as **COD_PENDING**. An unpaid online order is visible to the owner, but is not proof of payment.
- New products and variants need stock rows in Sanity before they can be ordered. The store treats missing stock rows as zero stock.
- Start Studio locally with `npm run studio:dev`; its local URL is normally `http://localhost:3333/studio`. Sanity editors sign in there separately from the store admin account.
- Register the admin account through the normal sign-up form, then grant its role with `npm run admin:promote -- <registered-email>`. This command requires `DATABASE_URL` and never accepts or stores a password.
- Order data is served only by `/api/admin/orders`, which checks the account's current database role on every request.

## Database

The Prisma schema is in `prisma/schema.prisma`. It defines:

- `User`: account identity, unique normalized email, bcrypt password hash, phone, and role.
- `Address`: a user's Nepal province, district, municipality, ward, street/tole, and optional landmark/postal code.
- `Order`: customer, payment and fulfillment status, calculated NPR totals, and a delivery-address snapshot.
- `OrderItem`: immutable product title, variant, image and price snapshots so later catalog edits do not change existing orders.

Related migrations: `prisma/migrations/20261209153500_init_accounts/migration.sql`, `prisma/migrations/20261215131500_add_username/migration.sql`, and `prisma/migrations/20261216173000_add_orders/migration.sql`.

## Checkout flow

1. New customers register; returning customers sign in.
2. The account API verifies the account and sets its session cookie.
3. The customer enters a delivery address; it is saved against the authenticated user.
4. Checkout displays payment selection. When placed, the server saves an order and price/address/item snapshots to PostgreSQL.
5. The order appears under **Admin → Customer orders** for fulfillment.

Online gateway checkout is not yet integrated, so Khalti/eSewa selections create orders that remain unpaid; do not treat selecting an online payment option as proof of payment.
