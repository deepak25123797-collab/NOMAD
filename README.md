# NOMAD Nepal

React + Vite storefront with a PostgreSQL-backed account API. Checkout requires a profile and saved Nepal delivery address before payment methods are shown.

The storefront page components live in `src/pages/` (`HomePage.tsx`, `StoryPage.tsx`, and `ContactPage.tsx`); shared navigation, catalog, and checkout UI are in `src/App.tsx`. Product content is managed in the separate Sanity project **NOMAD Clothing** (`mivmcb1n`) in the NOMAD organization (`osfkptala`), not in Flatter.

## Sanity content management

The standalone Studio lives in `studio/`. Editors sign in to Sanity and manage product names, slugs, prices, categories, product groups, search aliases, descriptions, colour options and their photos, sizes, new-arrival visibility, and shop availability there. Selecting a colour updates the product image from that colour's Sanity image; when an image is not uploaded yet, the storefront shows a matching colour tint instead. Search also understands common aliases such as bag/tote and pants/jeans. The Studio includes sample-product templates for upper-body clothing, pants/jeans, bags, co-ords, and accessories. Creating a template makes an inactive draft; add its required main and colour photos, review the sample copy and price, then publish and activate it before it appears in the shop. The **Website content** document manages the storefront's editable copy and images across the announcement bar, landing page, arrivals, shop headings and empty states, story, lookbook, contact page, and footer. Publish content to make it available on the storefront. Functional interface labels and checkout instructions remain in React; product categories in the home-page category strip and shop filters are derived from published Sanity products. The landing page is `/`, and the all-products catalog is `/shop`. The landing page shows up to four active products marked as New arrivals, ordered newest first; the shop shows all active published products.

Install dependencies in both the storefront and Studio, then start the Studio:

```sh
npm install
npm install --prefix studio
npm run studio:dev
```

Open the Studio URL shown in the terminal (normally `http://localhost:3333`) and sign in with your Sanity account. Start the storefront with `npm run dev:web`. Public product reads use the public `production` dataset; no Sanity write token is exposed to the browser. If Sanity prompts for CORS configuration, add your storefront origin (for local development, `http://localhost:5173`) with credentials disabled.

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

## Deploy for shared access

- `render.yaml` defines a Render web service and a shared PostgreSQL database. Deploy the repository using Render Blueprints; the blueprint builds the storefront, API, and Sanity Studio, applies database migrations before deploy, and serves them from one HTTPS origin.
- The configured Render web and PostgreSQL plans are paid plans. Review Render's current pricing and adjust the plans in `render.yaml` before creating resources if needed.
- Render generates `AUTH_SECRET` and supplies the database connection string. Its service host is used as the allowed application origin, so browser sign-in and account mutations work from the deployed site.
- After deploy, register the admin account on the deployed site, then use the Render service Shell to run `npm run admin:promote -- <registered-email>`. Do not put account passwords in source code or deployment configuration.
- Customers and admins use the same hosted database from every device. The Sanity Studio is available to authorized editors at `/studio`; Sanity itself still requires its own project access and login.

## Accounts and password security

- The storefront requires sign-in or account creation before browsing, and checks the existing server session on page load through `/api/auth/me`.
- Registration and sign-in happen on the server at `/api/auth/register` and `/api/auth/login`.
- Registration asks users to confirm their password; the browser checks that both entries match before sending the password once to the API.
- Registration validates inputs on the server, normalizes email addresses to lowercase, hashes passwords with bcrypt cost 12, and stores only `passwordHash` in PostgreSQL.
- Sign-in loads the stored hash and checks the submitted password with `bcrypt.compare`. When the email is not found, the API performs a dummy bcrypt comparison and returns the same `Invalid email or password` response.
- The browser never receives the password hash. Successful authentication creates a seven-day, HTTP-only, SameSite=Lax session cookie; it is marked Secure in production.
- Sign-in requests are rate limited. API payloads are validated with Zod, and mutations reject unexpected request origins.
- Delivery addresses are associated with the authenticated account and saved in PostgreSQL.

For production, deploy the API behind the same site origin (or a reverse proxy for `/api`) so the HTTP-only session cookie remains same-site. Set `APP_ORIGIN` to the exact storefront origin, configure HTTPS, and set `NODE_ENV=production`. Run `npm run db:deploy` as the deployment migration step.

## Admin dashboard

- Sign in with an administrator account and open `/admin` to review registered accounts and their delivery-address counts.
- The dashboard links to Sanity Studio for adding/editing products and managing storefront text. Start Studio locally with `npm run studio:dev`; its local URL is normally `http://localhost:3333/studio`.
- Register the admin account through the normal sign-up form, then grant its role with `npm run admin:promote -- <registered-email>`. This command requires `DATABASE_URL` and never accepts or stores a password.
- Admin user data is served only by `/api/admin/users`, which checks the account's current database role on every request.

## Database

The Prisma schema is in `prisma/schema.prisma`. It defines:

- `User`: account identity, unique normalized email, bcrypt password hash, phone, and role.
- `Address`: a user's Nepal province, district, municipality, ward, street/tole, and optional landmark/postal code.

Related migration: `prisma/migrations/20261209153500_init_accounts/migration.sql`.

## Checkout flow

1. New customers register; returning customers can switch to sign-in.
2. The account API verifies the account and sets its session cookie.
3. The customer enters their delivery address; it is stored against the authenticated user.
4. Only after the address is saved does checkout display the payment selection.

Payment gateway verification and order creation are not yet connected to this account API. Do not treat the current client-side payment selection as proof of payment.
