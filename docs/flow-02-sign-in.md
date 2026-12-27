# Sign in, and every request after

[All documentation](README.md) · Drawing to edit in draw.io: [02-sign-in.drawio](flow-02-sign-in.drawio)

```mermaid
sequenceDiagram
  actor S as Shopper
  participant B as Browser
  participant API as Server
  participant DB as Postgres

  S->>B: Username or email + password, presses Sign in
  B->>API: POST /api/auth/login
  API->>API: Rate limits: 10 tries per 15 min per connection,<br/>and 50 per 15 min per account (so nobody can lock the owner out)
  API->>DB: Find the user by username (in small letters) or email
  API->>API: Verify the password against the Argon2id hash<br/>(a made-up hash when the user does not exist,<br/>so both cases take the same time)
  alt Wrong
    API-->>B: 401 "Wrong username or password"
  else Right
    opt Old bcrypt hash, or "forgot password" was pending
      API->>DB: Store a new Argon2id hash, clear the request
    end
    API->>DB: INSERT Session (random id, ends in 7 days)
    API->>API: Make a signed session token (JWT, HS256)<br/>holding the user id, the session id and a mark of the password hash
    API-->>B: 200 user + Set-Cookie (HttpOnly, SameSite=Lax, Secure)
    opt The owner made this password (mustChangePassword)
      B-->>S: The account page, to choose a new password first
    end
  end

  Note over B,DB: On every later request
  B->>API: Any /api call with the cookie
  API->>API: Check the token's signature and expiry
  API->>DB: Does the Session row still exist?<br/>(signing out deletes it, so a copied cookie stops working)
  API->>DB: Read the user once for this request
  API->>API: Does the password mark still match?<br/>(changing the password signs out every other device)
  API-->>B: Answer, or 401 "Sign in to continue"

  Note over B,DB: Signing out
  B->>API: POST /api/auth/logout
  API->>DB: DELETE that Session row
  API-->>B: 204 + cookie cleared
```

Cookies made before 27 December 2026 have no session id. They keep working until they run out, within 7 days.

**Where it can break:**
- **100 sign-ins in one second.** The rate limits stop one person guessing passwords, but 100 different real
  shoppers all pass them. Each check costs about 8 ms of CPU and 19 MiB of memory. Node runs 4 at a time
  (`UV_THREADPOOL_SIZE` defaults to 4), so memory stays near 80 MiB. On this computer (16 cores), 100 checks
  together took 0.57 s, about 177 per second. Render's free plan has a small share of one CPU, so the same
  burst would likely take several seconds there. That is an estimate, not a measurement. A paid plan or a
  bigger thread pool would fix it.
- **Rate limits are kept in the server's memory.** They reset when the server restarts, and they would not be
  shared if a second server were ever added.
- **The database is down.** Sign-in fails with an error, and the shop's pages show "We cannot reach the shop"
  and keep retrying.
