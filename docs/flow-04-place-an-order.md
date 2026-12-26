# Place an order

[All documentation](README.md) · Drawing to edit in draw.io: [04-place-an-order.drawio](flow-04-place-an-order.drawio)

The most important flow. Prices come from Sanity, stock is taken off in Sanity, and the order is saved in
Postgres. If any step fails, the steps before it are undone.

```mermaid
sequenceDiagram
  actor S as Shopper
  participant C as Checkout page
  participant API as Server POST /api/orders
  participant San as Sanity (write token)
  participant DB as Postgres

  S->>C: Address, phone, payment method, presses Place order
  C->>API: items + address + method + idempotencyKey (a new UUID)
  API->>API: Signed in? Rate limit 20 orders per hour.<br/>Check every field (zod)
  API->>DB: Order with this idempotencyKey already?
  alt Already placed (double click, retried request)
    API-->>C: The same order again, never a second one
  end
  API->>DB: How many PENDING orders does this account have?
  alt 5 or more
    API-->>C: 429 "Please wait until they are confirmed"
  end
  API->>San: Read the live price, sizes and colours (circuit breaker, 15 s timeout)
  alt Sanity not answering
    API-->>C: 503 "Ordering is paused for a moment"
  end
  API->>API: Every item still for sale in that size and colour?<br/>Subtotal from Sanity prices, shipping<br/>(free from Rs 5,000, Rs 150 valley, Rs 250 elsewhere), 13% VAT
  API->>San: Take the stock off (transaction, only if the product<br/>has not changed since it was read, retried if it has)
  alt Not enough left
    San-->>API: OutOfStock
    API-->>C: 409 "Only 2 left of ..."
  end
  API->>DB: INSERT Order + OrderItems (with snapshots)
  alt Database fails
    API->>San: Put the stock back
    API-->>C: Error, nothing was ordered
  else Saved
    API-->>C: 201 the order (NMD-...)
    API->>DB: Remember the address for next time (a failure is only logged)
    C-->>S: Order page: number, total, how to pay
  end
```

**Where it can break:**
- **Two shoppers buy the last one at the same moment.** Both read stock 1. The first write wins. The second is
  refused because the product changed, retried, reads stock 0, and gets "has just sold out". Stock never goes
  below zero.
- **The owner is editing that product in the Studio during an order.** The draft's stock is changed too, so
  publishing the draft later does not undo the sale.
- **The Sanity token is deleted or wrong.** Orders get "paused for a moment". On the owner's computer a new
  token is made automatically (`scripts/sanity-token.ts`). On Render it must be replaced by hand.
- **The server crashes between taking the stock and saving the order.** The stock stays taken with no order
  for it. This is rare, and the owner would have to correct the number in the Studio.
