# Deployment checklist (free tiers)

## Database and hosting

- [x] Create a free PostgreSQL project at Neon and copy the pooled connection string, including `sslmode=require`.
- [x] Deploy this repository on Render through `render.yaml`, on the free plan.
- [x] In GitHub (Settings, Secrets and variables, Actions), add `DATABASE_URL` with the Neon **owner** login (`neondb_owner`) and `BACKUP_PASSPHRASE`. GitHub uses the owner login to apply database updates and make the nightly backup.
- [x] In Render, set `DATABASE_URL` to the limited **`nomad_app`** login, never the owner login. That is the only value Render needs: `AUTH_SECRET` and `SANITY_API_TOKEN` are read from the database table `AppSecret`.
- [x] Before the first deploy, keep `region: singapore` in `render.yaml`. Render cannot change it later.
- [x] Open `https://<service>.onrender.com/api/health`; it should return `{"status":"ok"}`.
- [x] Check `TRUST_PROXY_HOPS`. It is set to 3, which Render users report but Render does not document. If it is wrong, visitors can share one rate limit or get around it. (Checked 27 December 2026 on https://nomad-nepal-store.onrender.com: each visitor is counted by their own address, and a faked `X-Forwarded-For` does not get a fresh limit.)

## Shop

- [x] Add the Render address to Sanity CORS origins. No products load until you do. Allow credentials only if you use Studio at `/studio` there. Keep `http://localhost:5173` and `http://localhost:3333` (with credentials) too, or the shop and Studio on your own computer stop loading.
- [ ] Register the owner's account on the live site, then run `npm run admin:promote -- <email>` against the live database.
- [ ] In Admin, Items: enter stock for every item and replace the sample photos.
- [ ] In Admin, Website: add phone, WhatsApp and returns text, and upload your own eSewa and Khalti QR codes. Pay a small amount with each to check them.
- [x] Delete the `testcustomer` account and its orders, or change its password. (Deleted 27 December 2026.)
- [ ] Sign in, place a test order, cancel it, and check that the stock came back.

## Your own domain (optional, later)

- [ ] In Render, open the service, then Settings, Custom Domains, and add the domain.
- [ ] In Render, Environment, add `APP_ORIGIN` with the new address, such as `https://nomadnepal.com.np`. Separate several with commas. The Render address keeps working.
- [ ] Add the new address to Sanity CORS origins.

## Staying awake

Render's free plan sleeps after 15 minutes without visitors, and the next visitor waits about a minute. `KEEP_AWAKE` makes the shop visit itself every 10 minutes so this does not happen. It uses up to 744 of the 750 free hours a month, so do not run a second free web service in the same Render workspace: when the hours run out, Render stops them all until the next month. Set `KEEP_AWAKE` to `false` if you need a second one.
