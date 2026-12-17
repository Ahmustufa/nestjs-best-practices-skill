---
title: Drizzle ORM
scope: stack
category: orm
detect: [drizzle-orm]
---

# Drizzle ORM

Drizzle has no official Nest module, so connection ownership, shutdown and transactions are your responsibility. `drizzle-kit push` alters the schema directly with no migration history.

## Rules

- **MUST** `drizzle/versioned-migrations` — Use `drizzle-kit generate` plus a migration step (`drizzle-kit migrate` or `migrate()` at deploy time) for shared and production databases. Use `drizzle-kit push` only for local prototyping.
- **MUST** `drizzle/transactions` — Multi-step writes use `db.transaction(async (tx) => …)`, and `tx` is passed to every query in the unit of work.
- **SHOULD** `drizzle/single-provider` — Create the database instance once, in a `DatabaseModule` that provides it under a `Symbol` token via `useFactory` + `ConfigService` and exports it.
- **SHOULD** `drizzle/close-pool` — Close the underlying pool (`pool.end()`, `client.end()`) in `onApplicationShutdown`, with `app.enableShutdownHooks()` enabled.
- **SHOULD** `drizzle/no-leaked-row-types` — Don't return `$inferSelect` row types directly from API responses. Map them to response DTOs so schema changes don't silently change the API contract.
- **SHOULD** `drizzle/explicit-columns` — Select explicit columns on reads that touch sensitive tables, e.g. `db.select({ id: users.id, email: users.email })`.
- **SHOULD** `drizzle/unique-conflicts` — Handle unique-constraint conflicts without a racy check-then-insert. Use `.onConflictDoNothing({ target })` + `.returning()` and map an empty result to `409 Conflict`, or catch the driver error (Postgres code `23505`) in an exception filter.
- **CONSIDER** `drizzle/prepared-statements` — Use `.prepare()` for hot queries that run many times with different parameters.
- **CONSIDER** `drizzle/real-db-tests` — Test against a real database (PGlite, or Testcontainers Postgres) rather than mocking the query builder chain.

## When to Deviate

- Serverless drivers (Neon HTTP, PlanetScale, etc.) without a pool → there's nothing to close. Skip `drizzle/close-pool`.

## Example

```typescript
// database/database.module.ts
export const DRIZZLE = Symbol('DRIZZLE');
export type Database = NodePgDatabase<typeof schema>;

@Module({
  providers: [
    {
      provide: DRIZZLE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Database => {
        const pool = new Pool({ connectionString: config.getOrThrow<string>('DATABASE_URL') });
        return drizzle(pool, { schema });
      },
    },
  ],
  exports: [DRIZZLE],
})
export class DatabaseModule {}

// orders/orders.repository.ts
@Injectable()
export class OrdersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async createWithItems(input: NewOrder, items: NewOrderItem[]): Promise<Order> {
    return this.db.transaction(async (tx) => {
      const [order] = await tx.insert(orders).values(input).returning();
      await tx.insert(orderItems).values(items.map((i) => ({ ...i, orderId: order.id })));
      return order;
    });
  }
}
```

The pool isn't reachable from the `Database` value above. Provide the pool under its own token, or keep a reference to it in the module, so `onApplicationShutdown` can call `pool.end()`.

```bash
npx drizzle-kit generate   # writes SQL migration files
npx drizzle-kit migrate    # applies them
```

**Health:** there's no built-in indicator. Write a custom one that runs `` db.execute(sql`select 1`) ``. The indicator API depends on the version: `HealthIndicatorService` on Terminus v11+ (required on NestJS 12), the `HealthIndicator` base class on NestJS 10. Both are shown in `stacks/version/nest-12.md` and `nest-10.md`.

## See Also

- `core/data-access.md`
- `core/custom-providers.md`: Symbol tokens and `useFactory`
- `core/lifecycle.md`
- `core/health-checks.md`
