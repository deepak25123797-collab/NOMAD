# The owner changes a product

[All documentation](README.md) · Drawing to edit in draw.io: [08-owner-changes-a-product.drawio](flow-08-owner-changes-a-product.drawio)

```mermaid
sequenceDiagram
  actor Ow as Owner
  participant St as Sanity Studio (/studio)
  participant API as Server
  participant San as Sanity
  participant CDN as Sanity CDN
  participant B as Shoppers' browsers

  Ow->>St: Opens /studio
  St->>API: POST /api/auth/login (the shop's own sign-in)
  API-->>St: Only role ADMIN gets in
  Ow->>St: Edits name, price, photos, try-on photo, stock, then Publish
  St->>San: Saves the document
  San->>CDN: New copy, usually within a minute
  B->>CDN: Next visit loads the product list
  CDN-->>B: New prices, photos and stock
```

**Where it can break:** the CDN can show the old price for a short while, but an order always uses the live
price ([Place an order](flow-04-place-an-order.md)). Saving a product through the shop's own admin screen keeps the Studio-only try-on photo.
