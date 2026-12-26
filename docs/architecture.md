# The big picture

[All documentation](README.md) · Drawing to edit in draw.io: [overview.drawio](architecture.drawio)

```mermaid
flowchart LR
  shopper([Shopper's browser<br/>React shop])
  owner([Owner's browser<br/>Sanity Studio at /studio])
  subgraph render [Render web service, Singapore]
    server[Express server<br/>server/index.ts]
  end
  db[(Neon Postgres<br/>accounts, bags, orders)]
  sanity[(Sanity<br/>products, stock, photos, settings)]
  cdn[Sanity CDN<br/>fast read-only copy]
  gh[GitHub<br/>code, checks, nightly backup]

  shopper -- "/api: sign in, bag, orders" --> server
  shopper -- "product list and photos" --> cdn
  owner -- "edits products" --> sanity
  owner -- "/api/admin: orders, customers" --> server
  server -- Prisma --> db
  server -- "prices, stock changes (token)" --> sanity
  sanity --> cdn
  gh -- "deploy after checks pass" --> render
  gh -- "pg_dump every night" --> db
```

The shop reads the product list straight from the Sanity CDN, so browsing does not touch our server. Anything
that must be trusted goes through the server: prices at checkout, stock, accounts and orders.
