# Security

The renderer is sandboxed and context-isolated with Node integration disabled. A strict
Content Security Policy allows packaged local assets only. Navigation, popups, remote
content, generic shell execution, arbitrary filesystem paths, and raw SQL IPC are denied.

Passwords and PINs are hashed with Argon2id and unique salts. Login failures are
rate-limited per username/session, recorded without secrets, and return a generic error.
Sessions are random, short-lived in-memory capabilities invalidated at logout/app exit.
Backend authorization checks named permissions on every command. UI visibility is only
a convenience and is never the security boundary.

Default roles are permission bundles, not hardcoded policy. Admin override creates a
short-lived capability tied to an exact action/entity and produces a synchronous audit.
No default user or credential is shipped; first run creates the first administrator.

All mutation DTOs are runtime-validated. Prices and totals are loaded/calculated in the
main process; client totals are ignored. Paths are canonicalized and restricted to
approved media/backup roots. Logs redact PINs, passwords, tokens, and backup secrets.
Database and local backups inherit OS account protection; encrypted backups and database
encryption are a documented future deployment option.
