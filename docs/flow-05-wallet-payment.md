# Pay by eSewa or Khalti

[All documentation](README.md) · Drawing to edit in draw.io: [05-wallet-payment.drawio](flow-05-wallet-payment.drawio)

There is no payment gateway yet. The shopper pays to the owner's own wallet QR code, and the owner marks the
order paid after checking that the money arrived.

```mermaid
sequenceDiagram
  actor S as Shopper
  participant O as Order page (WalletPayment)
  participant W as eSewa or Khalti app
  actor Ow as Owner
  participant Ad as Studio orders screen
  participant API as Server
  participant DB as Postgres

  O->>O: Order is ESEWA or KHALTI and UNPAID
  O-->>S: The owner's QR picture (or the uploaded code),<br/>wallet number and the exact total
  S->>W: Scans the QR or saves the picture, pays the total
  W-->>Ow: Money arrives in the owner's wallet
  Ow->>Ad: Finds the order, checks the amount, presses Mark paid
  Ad->>API: PATCH /api/admin/orders/:id { paid: true }
  API->>API: Admin only
  API->>DB: paymentStatus = PAID (only for ESEWA or KHALTI orders)
  API-->>Ad: Done
  Note over S,O: The shopper sees "Paid" the next time the order page loads
```

**Where it can break:** everything depends on the owner checking by hand. A wrong amount, or money sent
without the order number, can only be matched by looking. Paying through the eSewa or Khalti merchant API
would make this automatic.
