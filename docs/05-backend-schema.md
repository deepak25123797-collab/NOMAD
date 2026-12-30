# 5. Backend schema: where customer data lives, and who can see it

[All documentation](README.md) · Previous: [4. Design brief](04-design-brief.md) · Next: [6. Implementation plan](06-implementation-plan.md) · Drawing: [05-backend-schema.drawio](05-backend-schema.drawio)

The tables and how they connect are in [Database](database.md) ([database.dbml](database.dbml) for dbdiagram.io).
This page answers the questions that matter for customers' data: what is kept, where, who can read it, for how
long, and how it is deleted. The public [privacy policy](/privacy) promises exactly this; change both together.

## Where everything lives

```mermaid
flowchart LR
  subgraph device [Customer's phone]
    ls[Browser storage<br/>bag, saved, size-finder measurements]
    ck[Cookie nomad_session<br/>7 days]
  end
  subgraph render [Render, Singapore]
    mem[Server memory<br/>rate-limit counters, up to 1 hour]
    logs[Request logs<br/>no IP addresses]
  end
  subgraph neon [Neon Postgres, Sydney]
    db[(User, Session, Address,<br/>Order, OrderItem, AppSecret)]
  end
  subgraph sanity [Sanity]
    cat[(Products, stock, stock records,<br/>photos, settings)]
  end
  gh[GitHub artifact<br/>encrypted backup, 30 days]
  pc[Owner's computer<br/>backup, 14 days]

  ck --> render
  render --> db
  render --> cat
  db -- nightly --> gh
  db -- "daily, on npm run dev" --> pc
```

Sanity holds no customer data. Orders change only stock counts there, plus a private stock record for each order
(`stockHold.<order id>`: product, colour, size and quantity, nothing about the person).

## Every piece of personal data

| Data | Where | Why | Kept | Deleted by |
| --- | --- | --- | --- | --- |
| Name, username, email, mobile | `User` | Sign-in, contact about orders | Until the account is deleted | Delete my account |
| Password | `User.passwordHash`, Argon2id only | Sign-in | Same | Same; changing the password replaces it |
| Terms agreed, and which version | `User.termsAcceptedAt`, `termsVersion` | Proof of agreement | Same | Same |
| Forgotten-password request | `User.passwordResetAskedAt` | Owner sends a new password | Until a new password, 7 days at most | Automatic |
| Password made by the owner | `User.mustChangePassword` (true or false only) | The customer chooses their own at the next sign-in | Until they do | Automatic |
| Bag and saved items | `User.bag`, `User.saved`, and a copy in browser storage | Same bag on every device | Until deleted / signing out clears the device copy | Delete my account / Sign out |
| Delivery addresses | `Address` | Faster checkout | Until the account is deleted | Delete my account (cascade) |
| Orders: name, phone, address, items, prices, payment | `Order.shippingAddress` (JSON), `OrderItem` | Delivery, sales records | As long as tax law requires | Kept when the account is deleted, with `userId` set to empty |
| Size-finder height, weight, measurements | Browser storage only (`nomad-size-finder`) | Size advice | Until sign-out | Sign out; never sent to the server |
| Session | Cookie `nomad_session` (HttpOnly, SameSite=Lax, Secure in production), and a `Session` row: a random id, the account and the end date | Stay signed in | 7 days, or until the password changes | Sign out deletes both; a new password deletes every other one; expired rows are cleared hourly; Delete my account (cascade) |
| IP address | Server memory only | Rate limits | Up to 1 hour | Automatic; never written down |
| Request log line | Render logs: time, route, status, duration, request id | Finding faults, speed (P95) | Render's log retention | Automatic |
| Backups | GitHub artifact (encrypted, AES-256-GCM) and the owner's computer (gzip, not encrypted) | Recovery | 30 days and 14 days | Automatic rotation |

## Who can see what

| Who | Can see | How it is enforced |
| --- | --- | --- |
| A customer | Their own account, addresses, bag, saved items and orders; any one order if they know its number **and** its phone number | Every query is filtered by the signed-in user's id (`server/orders.ts`, `shopper.ts`, `account.ts`); order lookups are rate-limited |
| The owner (role `ADMIN`) | All orders and customer accounts, through Studio's Orders tab | `requireAdmin` on every `/api/admin` route. Admin accounts are made only with `npm run admin:promote` on the owner's computer. |
| Server code | The rows of every table, but not the tables themselves | Signs in as `nomad_app`, which can read and change rows only: creating, changing, emptying or dropping tables is refused. The owner login `neondb_owner` is kept only as a GitHub secret, for database updates and backups. |
| Neon, Render | The database and the running server, as our providers | Their terms and data-processing agreements |
| Sanity project members | Products, stock, settings: no customer data | Sanity's own roles |
| GitHub | The encrypted backup only. The repository is public, so the backup is encrypted with `BACKUP_PASSPHRASE`, which only the owner has. | Encryption, not access control |
| Anyone else | Nothing | Sessions are signed with `AUTH_SECRET`; other sites cannot send changes (origin check); the content policy stops injected scripts |
| Server only | `AppSecret` (`AUTH_SECRET`, `SANITY_API_TOKEN`, `BACKUP_PASSPHRASE`) | Read by the server when it starts. No API route reads or returns it, and backups leave its rows out |

## Rules for anyone changing the schema

1. **New personal data needs a reason** and a row in the table above, and in the privacy policy, in the same change.
2. **Say how it is deleted.** Either it cascades from `User`, or "Delete my account" in `server/account.ts` handles it.
3. **Never put customer data in Sanity.** Its CDN is public.
4. **Never log personal data.** The request log has a fixed set of fields (`server/observability.ts`); keep it that way.
5. **Migrations only.** Change `prisma/schema.prisma`, run `npm run db:migrate` on a test database, commit the
   migration. After a push to `main`, GitHub applies it to the live database with the owner login once every check
   has passed, so a failed check never touches the database. A new table gets `nomad_app`'s row rights by itself.
6. **Test on a throwaway database** before the live one: a Neon branch, or a local in-memory Postgres (PGlite).
