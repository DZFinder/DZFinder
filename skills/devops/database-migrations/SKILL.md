---
name: database-migrations
description: Database migration best practices covering reversible migrations, zero-downtime strategies, data migrations, testing, and rollback procedures
domain: devops
subdomain: database
origin: agentix
tags: [database-migrations, schema-migration, zero-downtime, reversible-migration, data-migration, rollback]
tools:
  - bash
  - glob
  - grep
  - read
  - edit
  - write
---

# Database Migration Best Practices

## When to Activate

- Writing or reviewing database migration scripts
- Planning schema changes for a production database
- Designing zero-downtime migration strategies
- Troubleshooting failed migrations or rollback scenarios
- Establishing migration conventions for a new project or team

## Workflow

1. **Classify the migration** — Schema-only, data-only, or combined; additive or destructive
2. **Choose the strategy** — Use the Decision Matrix to match migration type to approach
3. **Write the migration** — Follow naming conventions, make it reversible, keep it small
4. **Test locally** — Run against a copy of production data; verify both up and down paths
5. **Apply in staging** — Validate on a staging database with production-like volume
6. **Execute in production** — Deploy during low-traffic windows; monitor for errors
7. **Verify and document** — Confirm schema state; log the migration and any deviations

## Reversible Migrations

Every migration must include a `down` path that restores the previous state.

| Operation (Up)          | Reversible Down             |
|--------------------------|-----------------------------|
| CREATE TABLE             | DROP TABLE                  |
| ADD COLUMN               | DROP COLUMN                 |
| RENAME COLUMN            | RENAME COLUMN back          |
| ADD INDEX                | DROP INDEX                  |
| ADD CONSTRAINT           | DROP CONSTRAINT             |
| INSERT data              | DELETE WHERE condition      |
| UPDATE data              | UPDATE with previous values |

Guidelines:
- Never write a migration without a corresponding rollback
- Test the `down` path as rigorously as the `up` path
- Document irreversible operations explicitly and get sign-off

## Data Migrations

- Separate data migrations from schema migrations when possible
- Batch large data changes to avoid locking tables — process in chunks (e.g., 1000 rows per batch)
- Use idempotent operations — `INSERT ... ON CONFLICT DO NOTHING`, `UPDATE ... WHERE NOT`
- For large tables, consider:
  - Writing a background job instead of a migration script
  - Using temporary columns and backfilling incrementally
  - Creating a new table and swapping rather than altering in-place

## Zero-Downtime Migrations

The expand-contract pattern for non-breaking changes:

1. **Expand** — Add the new schema element (column, table, index) alongside the old one
2. **Migrate** — Deploy code that writes to both old and new; backfill existing data
3. **Contract** — Remove the old schema element only after all code references are gone

Example — Renaming a column:
1. Add new column `email_new` alongside `email`
2. Deploy code that writes to both; backfill `email_new` from `email`
3. Deploy code that reads only from `email_new`
4. Remove `email` column

## Migration Testing

| Test Type              | What It Validates                                    |
|------------------------|------------------------------------------------------|
| Unit (up/down)         | Migration applies and reverses correctly             |
| Idempotency            | Running migration twice produces same result         |
| Performance            | Migration completes within time limit on prod-scale data |
| Data integrity         | Constraints, indexes, and data are consistent after migration |
| Integration            | Application code works with new schema               |

## Rollback Procedures

| Scenario                        | Action                                              |
|---------------------------------|------------------------------------------------------|
| Migration fails mid-execution   | Run the `down` migration for the failed step only    |
| Migration succeeds but app fails | Revert application code; schema may remain (expand-contract) |
| Data migration corrupted data   | Restore from backup; re-apply migrations up to target |
| Irreversible migration applied  | Write a compensating migration; update documentation |
| Multiple migrations to undo     | Roll back in reverse order, one at a time            |

## Decision Matrix

| Migration Type                    | Strategy                                               |
|-----------------------------------|--------------------------------------------------------|
| Additive schema (new table/column)| Direct migration; backward-compatible                  |
| Additive schema with index        | Create index concurrently (CONCURRENTLY in Postgres)   |
| Destructive schema (drop column)  | Expand-contract: stop reading → stop writing → drop    |
| Rename column                     | Expand-contract: add new → dual-write → migrate → drop old |
| Change column type                | Add new column → dual-write → backfill → swap → drop   |
| Large data migration              | Batched background job with progress tracking          |
| Small data migration (< 10k rows) | Direct migration script with transaction               |
| Add NOT NULL constraint           | Add column nullable → backfill → add constraint        |
| Add foreign key                   | Add column → backfill → add FK with VALIDATE           |

## Examples

### Example 1: Expand-Contract for Adding a NOT NULL Column

```sql
-- Step 1 (Expand): Add nullable column
ALTER TABLE users ADD COLUMN phone VARCHAR(20);

-- Step 2 (Migrate): Backfill in batches
UPDATE users SET phone = default_phone WHERE phone IS NULL LIMIT 1000;
-- Repeat until complete

-- Step 3 (Contract): Add NOT NULL constraint
ALTER TABLE users ALTER COLUMN phone SET NOT NULL;
```

### Example 2: Batched Data Migration

```python
BATCH_SIZE = 1000
offset = 0
while True:
    rows = db.execute(
        "SELECT id FROM orders WHERE status IS NULL LIMIT %s OFFSET %s",
        (BATCH_SIZE, offset)
    )
    if not rows:
        break
    db.execute(
        "UPDATE orders SET status = 'pending' WHERE id IN %s",
        (tuple(r.id for r in rows),)
    )
    offset += BATCH_SIZE
```

### Example 3: Reversible Migration with Down Path

```sql
-- Up
CREATE INDEX CONCURRENTLY idx_orders_created_at ON orders (created_at);

-- Down
DROP INDEX CONCURRENTLY idx_orders_created_at;
```

## Anti-Patterns

| Anti-Pattern                                | Why It Hurts                                      | Fix                                               |
|---------------------------------------------|---------------------------------------------------|---------------------------------------------------|
| Irreversible migrations                     | Cannot roll back; forces point-in-time recovery   | Always write a down migration                     |
| Migrating data and schema together          | One failure point can corrupt both                | Separate schema and data migrations               |
| No backup before migrating                  | No recovery path if migration corrupts data       | Take a backup or snapshot before every migration  |
| Long-running migrations in a transaction    | Holds locks, blocks reads/writes, can timeout     | Use batched, lock-free approaches                 |
| ALTER TABLE on large tables without care    | Full table lock; downtime for large tables        | Use expand-contract; add indexes concurrently     |
| Skipping staging validation                 | Surprises in production                           | Test on production-like data in staging first     |
| Untested down migrations                    | Rollback fails when you need it most              | Test down path every time you test the up path    |
