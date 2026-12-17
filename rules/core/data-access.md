---
title: Data Access
scope: core
category: core
detect: []
---

# Data Access

These rules hold whatever the ORM. Schema drift, partial writes, N+1 queries and leaked columns are the database bugs most often seen in production NestJS apps.

## Rules

- **MUST** `data-access/migrations-only` — Change the schema through versioned, committed migrations. Never auto-sync or push the schema in production (`synchronize: true`, `prisma db push`, `drizzle-kit push`, Mongoose `autoIndex` on large collections).
- **MUST** `data-access/transactions` — Run writes that must succeed or fail together inside one transaction, and pass the transaction handle to every query in that unit of work.
- **MUST** `data-access/no-secret-columns-out` — Select only the columns you need for responses. Password hashes and secrets never leave the data layer except to the code that checks them.
- **SHOULD** `data-access/avoid-n-plus-one` — Load relations with joins, `IN (...)` batches or DataLoader. Never query inside a loop over a result set.
- **SHOULD** `data-access/no-orm-types-in-api` — ORM entities and generated model types don't appear in controller signatures or response types. Map them first (see `controllers/map-responses`).
- **SHOULD** `data-access/paginate-lists` — List queries take a limit with a server-side maximum. Use cursor pagination for large or fast-growing tables.
- **SHOULD** `data-access/repository-boundary` — Keep queries in one layer (a repository, or the service in small apps) so you can find and test them, rather than spread across controllers and guards.
- **SHOULD** `data-access/index-filters` — Index every column used in common `WHERE` / `ORDER BY` clauses, especially `tenantId` and foreign keys.
- **CONSIDER** `data-access/id-strategy` — For new tables whose IDs are exposed publicly, use UUIDv7 or ULID. They're unguessable and still sort well in indexes. Existing tables keep their ID strategy.

## When to Deviate

- One-off scripts and seeders run outside the request path → batching rules still apply, but pagination doesn't.
- Read replicas or eventual consistency are in play → the transaction rule applies per write model. Document what's allowed to be stale.

## Example

```typescript
@Injectable()
export class TransfersService {
  constructor(
    private readonly db: UnitOfWork,          // project's transaction abstraction
    private readonly accounts: AccountsRepository,
  ) {}

  async transfer(fromId: string, toId: string, amountCents: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      const from = await this.accounts.findForUpdate(tx, fromId);
      if (from.balanceCents < amountCents) throw new ConflictException('Insufficient funds');
      await this.accounts.adjustBalance(tx, fromId, -amountCents);
      await this.accounts.adjustBalance(tx, toId, amountCents);
    }); // both writes commit or neither does
  }
}
```

## See Also

- `stacks/orm/typeorm.md`, `stacks/orm/prisma.md`, `stacks/orm/drizzle.md`, `stacks/orm/mongoose.md`: transactions, migrations and module setup for each ORM.
- `core/multi-tenancy.md`: tenant scoping on every query.
- `core/validation.md`: output shapes.
