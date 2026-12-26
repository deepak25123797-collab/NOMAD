# Create an account

[All documentation](README.md) · Drawing to edit in draw.io: [01-create-account.drawio](flow-01-create-account.drawio)

```mermaid
sequenceDiagram
  actor S as Shopper
  participant B as Browser (LoginPage)
  participant API as Server /api/auth/register
  participant DB as Postgres

  S->>B: Fills name, username, email, phone, password,<br/>ticks "I agree to the terms" and "18 or older"
  B->>API: POST /api/auth/register
  API->>API: Rate limit (20 per 15 min per connection)<br/>Check the fields and both boxes (zod)<br/>Refuse common or own-name passwords
  API->>DB: Is the username or email taken?
  alt Taken
    API-->>B: 409 "That username is taken" or "Sign in instead"
  else Free
    API->>API: Hash the password (Argon2id, 19 MiB, 2 passes)
    API->>DB: INSERT User, with termsAcceptedAt and termsVersion
    API-->>B: 201 + session cookie (HttpOnly, 7 days)
    B-->>S: Signed in, shop opens
  end
```

**Where it can break:** two people register the same username at the same moment. Both pass the "is it
taken" check, but the database's unique index refuses the second one, and the server answers 409 instead of
crashing.
