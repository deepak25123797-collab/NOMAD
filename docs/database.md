# Database

[All documentation](README.md) · Drawing to edit in draw.io: [database.drawio](database.drawio)

To see it as a picture you can move around, paste [database.dbml](database.dbml) into [dbdiagram.io](https://dbdiagram.io/d).

Who can see each piece of this, and how long it is kept: [5. Backend schema](05-backend-schema.md).

Products are not in Postgres. An order item stores the Sanity product id plus a copy (snapshot) of the name,
size, colour, photo and price at the time of the order.

```mermaid
erDiagram
  User ||--o{ Address : "has saved"
  User ||--o{ Order : places
  Order ||--|{ OrderItem : contains
  OrderItem }o--|| SanityProduct : "copy of (no foreign key)"

  User {
    string id PK
    string username UK
    string email UK
    string passwordHash "Argon2id"
    string phone
    enum role "CUSTOMER or ADMIN"
    json bag "the bag, kept across sign-outs"
    string_array saved "favourite product ids"
    datetime passwordResetAskedAt
    datetime termsAcceptedAt "when they agreed at sign-up"
    string termsVersion "which terms, as 2026-12-26"
  }
  Address {
    string id PK
    string userId FK
    string district
    string municipality
    string street
  }
  Order {
    string id PK
    string orderNumber UK "NMD-20261225-A1B2C3"
    string idempotencyKey UK "stops double orders"
    string userId FK
    enum status "PENDING to DELIVERED or CANCELLED"
    enum paymentMethod "ESEWA KHALTI COD WHATSAPP"
    enum paymentStatus "UNPAID COD_PENDING PAID"
    int subtotal
    int shipping
    int tax "13 percent VAT"
    int total
    json shippingAddress
  }
  OrderItem {
    string id PK
    string orderId FK
    string sanityProductId
    string titleSnapshot
    string sizeSnapshot
    string colourSnapshot
    int unitPriceSnapshot
    int quantity
  }
  SanityProduct {
    string _id "lives in Sanity"
    int price
    array colorVariants "name, photo, try-on photo, stock by size"
  }
```
