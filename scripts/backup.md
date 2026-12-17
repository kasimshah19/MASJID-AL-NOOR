# MongoDB Atlas Manual Backup & Restore Guide (`mongodump` / `mongorestore`)

MongoDB Atlas Free Tier (**M0**) does **not** include automated cloud snapshots. Schedule regular manual exports (for example weekly, and before any major update).

## Prerequisites

Install **MongoDB Database Tools** (`mongodump`, `mongorestore`) locally from MongoDB's official downloads page.

---

## 1. Create a Compressed Backup (`mongodump`)

Replace `<PROD_MONGODB_URI>` with your production Atlas connection string (keep exported archives outside the git repository, e.g., in an encrypted cloud folder or local `backups/` directory outside `MASJID-AL-NOOR`):

```bash
mongodump --uri="<PROD_MONGODB_URI>" --archive="masjid-al-noor-$(date +%Y-%m-%d).gz" --gzip
```

*(Windows PowerShell date helper: `masjid-al-noor-$(Get-Date -Format 'yyyy-MM-dd').gz`)*

Verify the command finishes with `done dumping ...` for:
- `users`
- `prayertimes`
- `announcements`
- `masjidsettings`

---

## 2. Restore from a Backup (`mongorestore`)

To restore into a clean database or overwrite collections safely during recovery (`--drop` replaces existing documents in restored collections):

```bash
mongorestore --uri="<TARGET_MONGODB_URI>" --archive="masjid-al-noor-YYYY-MM-DD.gz" --gzip --drop
```

> **Tip:** Always test restoring a backup into a staging database first before restoring over production! After restoring, sync indexes via `cd server && npm run db:indexes`.
