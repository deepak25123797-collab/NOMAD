# Add to bag and favourites

[All documentation](README.md) · Drawing to edit in draw.io: [03-bag-and-favourites.drawio](flow-03-bag-and-favourites.drawio)

The bag is kept in the browser first, so it feels instant, and saved to the account shortly after.

```mermaid
sequenceDiagram
  actor S as Shopper
  participant P as Product page
  participant St as Browser store (zustand, localStorage)
  participant API as Server /api/shopper
  participant DB as Postgres

  S->>P: Picks colour and size, presses Add to bag
  P->>P: No size picked, or sold out in that colour?<br/>Then "Choose a size first" and stop
  P->>St: add(product, size, colour)
  St->>St: Not more than the stock or 10 of one item<br/>Saved in localStorage at once
  St-->>S: "Added" message, bag count goes up
  St->>API: PUT /api/shopper { bag, saved }, a moment later<br/>(many quick changes become one save)
  API->>API: Signed in? Check the list (max 30 lines, 200 saved)
  API->>DB: UPDATE User SET bag, saved
  Note over St,API: Closing the tab still sends the last change (keepalive)

  Note over S,DB: Signing in on another device
  St->>API: GET /api/shopper
  API->>DB: Read bag and saved
  API-->>St: The account's bag and favourites
```

**Where it can break:**
- The bag holds product ids only. Prices are never taken from the browser: the server reads them from Sanity
  when the order is placed.
- If the save fails because the shopper is offline, the bag is still in the browser and goes up with the
  next change.
