# Track or cancel an order

[All documentation](README.md) · Drawing to edit in draw.io: [06-track-or-cancel.drawio](flow-06-track-or-cancel.drawio)

Works without signing in, with the order number and the phone number on the order.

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
  API->>DB: Find the order by number
  API->>API: Is it this signed-in account's order,<br/>or do the last 10 digits of the phone match?
  alt No
    API-->>T: 404, the same answer whether the order exists or not
  else Yes
    API-->>T: Status, items, total
  end

  S->>T: Presses Cancel
  T->>API: POST /api/orders/cancel
  API->>DB: UPDATE status = CANCELLED, only if still PENDING
  alt The shop already confirmed it
    API-->>T: 409 "Please contact us"
  else Cancelled
    API->>San: Put the stock back
    API-->>T: Cancelled
  end
```
