# Render deployment checklist

- [ ] Create a Render Blueprint from the GitHub repository and wait for the service and PostgreSQL database to finish deploying.
- [ ] Add the deployed Render URL to Sanity CORS for project `mivmcb1n`, with credentials disabled.
- [ ] Register the admin account on the live site and sign in once.
- [ ] In the Render Shell, run `npm run admin:promote -- <email>` with the registered admin email; then sign out and back in.
- [ ] Open `/studio`, sign in to Sanity, and publish products and the Website content document.
