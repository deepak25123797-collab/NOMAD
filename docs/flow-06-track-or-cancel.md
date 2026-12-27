# Track or cancel an order

[All documentation](README.md) · Drawing to edit in draw.io: [06-track-or-cancel.drawio](flow-06-track-or-cancel.drawio)

The Track page is behind sign-in like the rest of the shop, but the lookup does not check whose account placed the order: the order number and the phone number on the order are enough. That way someone can follow an order they placed for a family member.

```mermaid
sequenceDiagram
  actor S as Shopper
  participant T as Track page
  participant API as Server
  participant DB as Postgres
  participant San as Sanity

  S->>T: Order number + mobile number
  T->>API: POST /api/orders/lookup
  API->>API: Rate limit 40 tries per 15 min (order numbers can be guessed at)
  API->>DB: Find the order by number (not one still being placed)
  API->>API: Is it this signed-in account's order,<br/>or do the last 10 digits of the phone match?
  alt No
    API-->>T: 404, the same answer whether the order exists or not
  else Yes
    API-->>T: Status, items, total
  end

  S->>T: Presses Cancel
  T->>API: POST /api/orders/cancel
  API->>DB: UPDATE status = CANCELLED, stockState = RETURNING, only if still PENDING
  alt The shop already confirmed it
    API-->>T: 409 "Please contact us"
  else Cancelled
    API->>San: One transaction: put the stock back and delete the order's stock record
    API->>DB: stockState = RETURNED
    API-->>T: Cancelled
  end
```

If Sanity is not answering, the order stays cancelled and RETURNING, and the minute-by-minute check puts the stock
back as soon as Sanity answers again.
