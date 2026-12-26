# Deploy and nightly backup

[All documentation](README.md) · Drawing to edit in draw.io: [deploy-and-backup.drawio](deploy-and-backup.drawio)

```mermaid
sequenceDiagram
  actor Dev as Developer
  participant GH as GitHub
  participant CI as Checks (ci.yml)
  participant R as Render
  participant DB as Neon Postgres
  participant BK as Backup job (backup.yml)

  Dev->>GH: git push to main
  GH->>CI: Lint, build, database migrations on a test Postgres 18,<br/>start the shop, check pages, API tests
  alt A check fails
    CI-->>Dev: Red, Render does not deploy
  else All pass
    CI-->>R: Checks passed (autoDeployTrigger: checksPass)
    R->>R: npm ci, build the Studio and the shop
    R->>DB: prisma migrate deploy (last, so a failed build never touches the data)
    R->>R: Switch to the new version
  end

  Note over BK,DB: Every night at 03:00 Nepal time
  BK->>DB: pg_dump (Postgres 18 tools)
  BK->>BK: Restore it into a scratch Postgres to prove it works
  BK->>BK: Lock with BACKUP_PASSPHRASE (AES-256-GCM)
  BK->>GH: Keep as a private artifact for 30 days
```

**Where it can break:** the backup job needs the GitHub secrets `DATABASE_URL` and `BACKUP_PASSPHRASE`, and
fails every night until they are set. Sanity (products, stock) has its own history in Sanity, and is not
part of this backup.
