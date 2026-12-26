# Local Storage & Persistence

Offline-first native IndexedDB layer (`cashdrift-local-v1`, schema v7, zero external dependencies):

- `db.ts` — Database initialization, non-destructive schema migrations (v1 → v7, including retiring obsolete `pendingCaptures` in v7), and promise helpers
- `repository.ts` — CRUD operations for transactions, budget profile, goals, recurring bills, categories, category budgets, reminders, customization/presets, onboarding state, full local record clearing (including reminders), and atomic full backup restore (`restoreBackupAtomic`)
- `backup.ts` — Pure versioned JSON backup export/validation/restore (backward compatible with older backups lacking `reminders`, validates linked bill references) and formula-safe CSV transaction export
- `backup.test.ts` — Unit tests for round-trip JSON backup/restore, legacy compatibility, validation rejections, and CSV formatting
