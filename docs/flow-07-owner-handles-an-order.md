# The owner handles an order

[All documentation](README.md) · Drawing to edit in draw.io: [07-owner-handles-an-order.drawio](flow-07-owner-handles-an-order.drawio)

```mermaid
stateDiagram-v2
  [*] --> PENDING: Shopper places the order<br/>(stock taken off)
  PENDING --> CONFIRMED: Owner confirms
  PENDING --> CANCELLED: Shopper or owner cancels<br/>(stock put back)
  CONFIRMED --> DELIVERED: Owner marks delivered
  CONFIRMED --> CANCELLED: Owner cancels<br/>(stock put back)
  SHIPPED --> DELIVERED
  SHIPPED --> CANCELLED
  DELIVERED --> [*]
  CANCELLED --> [*]: Owner may delete it<br/>(only once its stock is back)
```

Delivered orders cannot be deleted: they are sales records. Each change is one database update with a condition (`WHERE status IN (...)`). If two people press buttons at
the same time, only one change happens, and the other is told to refresh. Payment is separate: eSewa and
Khalti orders go from UNPAID to PAID by hand ([Pay by eSewa or Khalti](flow-05-wallet-payment.md)). Cash orders stay COD_PENDING until they are delivered.
