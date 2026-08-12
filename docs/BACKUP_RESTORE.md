# Backup and Restore

Backups contain a consistent SQLite snapshot, product media, configuration, and a
manifest with format/app/schema versions, device/branch IDs, timestamps, file sizes,
and SHA-256 hashes. Archives never contain plaintext credentials beyond the already
hashed database representation.

```mermaid
sequenceDiagram
  participant Admin
  participant App
  participant DB
  participant Target as Local/USB target
  Admin->>App: request backup
  App->>DB: SQLite online backup/checkpoint snapshot
  App->>App: stage DB + media + manifest
  App->>App: hash files and archive
  App->>Target: write temporary archive, fsync, rename
  App->>Target: read back and SHA-256 verify
  App-->>Admin: success only after verification
```

Restore is Admin-only with fresh PIN authorization. The app validates the archive path,
manifest, hashes, format/schema compatibility, and free space. It creates and verifies
an emergency backup, closes database workers, restores into a staging directory, runs
migrations and `PRAGMA integrity_check`, then atomically swaps data directories and
restarts. If any check fails, current data remains active. Restore intent, result, and
emergency backup are audited.

Automatic retention is 7 daily, 4 weekly, and 12 monthly snapshots. Deletion applies
only to verified managed backup files, never arbitrary user paths. USB removal and short
writes produce a visible failed backup record.

The scheduler checks at startup and every six hours, creates any missing daily, weekly,
or monthly tier, and prunes only archives inside the managed backup directory. Manual
USB backups use an OS directory chooser and the same snapshot, manifest, read-back, and
audit pipeline as local backups.
