# Place an order

[All documentation](README.md) · Drawing to edit in draw.io: [04-place-an-order.drawio](flow-04-place-an-order.drawio)

The most important flow. Prices come from Sanity, stock is taken off in Sanity, and the order is saved in
Postgres. The order is saved first but hidden; taking the stock also writes a small private stock record for the
order in Sanity in the same step. So whatever fails, and wherever the server stops, something is left that shows
what happened, and a check that runs every minute puts it right.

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
  API->>DB: INSERT Order (stockState TAKING, hidden everywhere) + OrderItems<br/>(a new order number if that one was already used)
  API->>San: One transaction: take the stock off and write stockHold.&lt;order id&gt;<br/>(only if the product has not changed since it was read, retried if it has)
  alt Not enough left, or Sanity fails
    San-->>API: OutOfStock / error
    API->>DB: DELETE the hidden order
    API-->>C: 409 "Only 2 left of ..." or 503 "paused for a moment"
  else Taken
    API->>DB: stockState TAKEN (the order now shows)
    API-->>C: 201 the order (NMD-...)
    API->>DB: Remember the address for next time (a failure is only logged)
    C-->>S: Order page: number, total, how to pay
  end
```

The minute-by-minute check (`server/stockSweeper.ts`):
- an order still TAKING after 10 minutes is kept (TAKEN) if its stock record exists, and deleted if not;
- a stock record older than 10 minutes with no order puts its stock back;
- a cancelled order whose stock has not gone back yet (Sanity was down) is tried again;
- a delivered order's stock record is dropped (the stock stays sold).

**Where it can break:**
- **Two shoppers buy the last one at the same moment.** Both read stock 1. The first write wins. The second is
  refused because the product changed, retried, reads stock 0, and gets "has just sold out". Stock never goes
  below zero.
- **The owner is editing that product in the Studio during an order.** The draft's stock is changed too, so
  publishing the draft later does not undo the sale.
- **The Sanity token is deleted or wrong.** Orders get "paused for a moment". On the owner's computer a new
  token is made automatically (`scripts/sanity-token.ts`) and saved in the database. The live server reads the newest
  one from there when Sanity refuses its token, and tries again. It is never pasted into Render's settings.
- **The server crashes, or Sanity's answer is lost, half-way.** The order row and the stock record show what
  happened, and the check above puts it right within about 11 minutes. Stock can never be returned twice: the
  return deletes the stock record in the same transaction, and only once.
