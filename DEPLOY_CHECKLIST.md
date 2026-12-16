# Zero-cost deployment checklist

## Free PostgreSQL

- [ ] Create a free PostgreSQL project at Neon (or another provider with a permanent free database tier).
- [ ] Copy the Neon pooled connection string, which should include `sslmode=require`.
- [ ] Create a Render account and deploy the repository through `render.yaml`; select the free web-service plan.
- [ ] In the Render dashboard, set `DATABASE_URL` to the Neon connection string.
- [ ] In the Render dashboard, set `SANITY_API_TOKEN` to a server-only Sanity API token with permission to read and update products in the configured dataset.
- [ ] Set `AUTH_SECRET` to a random value of at least 32 characters if Render did not generate it.
- [ ] Trigger a deploy and confirm `https://<service>.onrender.com/api/health` returns `{"status":"ok"}`.

## Sanity and the website

- [ ] Add the deployed Render URL to Sanity CORS for project `mivmcb1n`, with credentials disabled.
- [ ] Add `https://<service>.onrender.com` as an allowed Sanity origin if Studio is exposed there.
- [ ] Register the admin account on the live site and sign in once.
- [ ] In the Render Shell, run `npm run admin:promote -- <email>` with the registered admin email, then sign out and back in.
- [ ] Open `/studio`, sign in to Sanity, add stock rows for each colour/size variant, then publish products and the Website content document.

The free Render web service may sleep after inactivity and the first request may take longer. Neon and Sanity usage must remain within their provider free-tier limits.
