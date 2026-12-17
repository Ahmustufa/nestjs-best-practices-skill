---
title: Prisma
scope: stack
category: orm
detect: ["@prisma/client"]
---

# Prisma

Each `PrismaClient` opens its own connection pool, so listing `PrismaService` in several modules' providers multiplies connections. Prisma also treats `undefined` in a `where` clause as "no filter". A missing tenant ID therefore returns every tenant's rows.

## Rules

- **MUST** `prisma/single-client` — Exactly one `PrismaService` (extends `PrismaClient`), provided by a `PrismaModule` that exports it (or is `@Global()`). Feature modules import `PrismaModule` and never list `PrismaService` in their own `providers`.
- **MUST** `prisma/migrate-deploy` — Use `prisma migrate deploy` in CI and production. Never run `prisma db push` or `prisma migrate dev` against shared or production databases.
- **MUST** `prisma/fail-closed-filters` — Validate that scoping values (`tenantId`, `userId`) are defined before querying. `where: { tenantId: undefined }` matches every row.
- **MUST** `prisma/transactions` — Multi-step writes use `$transaction`: the array form for independent operations, the interactive form (`async (tx) => …`) when later steps depend on earlier results. Inside the callback, use `tx`, not `this.prisma`.
- **SHOULD** `prisma/lifecycle` — `$connect()` in `onModuleInit` and `$disconnect()` in `onModuleDestroy`, with `app.enableShutdownHooks()` in `main.ts`.
- **SHOULD** `prisma/select-fields` — Use `select` (or `omit`, if your Prisma version supports it) so password hashes and internal columns never leave the service.
- **SHOULD** `prisma/map-known-errors` — Map `PrismaClientKnownRequestError` codes in an exception filter: `P2002` (unique constraint) → 409, `P2025` (record not found) → 404.
- **SHOULD** `prisma/serialize-decimal-bigint` — Map `Decimal` and `BigInt` explicitly in response mappers (usually `.toString()`). `JSON.stringify` throws on `BigInt`. `Decimal` serializes via `toJSON()` but with unpredictable formatting, so fix the scale (e.g. `toFixed(2)`) for money.
- **CONSIDER** `prisma/tenant-extension` — In multi-tenant apps, enforce `tenantId` centrally with a client extension (`$extends({ query: … })`) that injects the filter and throws when no tenant is in context.

## When to Deviate

- Serverless or edge runtimes with a connection pooler or Accelerate → follow Prisma's deployment guide for client instantiation. `prisma/single-client` still applies per process.
- Local prototyping on a throwaway database → `db push` is fine there.

## Example

```typescript
// prisma/prisma.service.ts
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> { await this.$connect(); }
  async onModuleDestroy(): Promise<void> { await this.$disconnect(); }
}

// prisma/prisma.module.ts
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}

// common/filters/prisma-exception.filter.ts
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    if (e.code === 'P2002') return super.catch(new ConflictException('Resource already exists'), host);
    if (e.code === 'P2025') return super.catch(new NotFoundException(), host);
    return super.catch(e, host);
  }
}
```

```typescript
// Interactive transaction
await this.prisma.$transaction(async (tx) => {
  const order = await tx.order.create({ data: { tenantId, total } });
  await tx.inventory.update({ where: { id: itemId }, data: { stock: { decrement: 1 } } });
  return order;
});
```

**Testing:** mock `PrismaService` with `jest-mock-extended` / `vitest-mock-extended` (`mockDeep<PrismaClient>()`) for unit tests. Use a real test database for transactions and constraint behaviour.

**Health:** `@nestjs/terminus` ships a `PrismaHealthIndicator` (`pingCheck('database', prismaService)`). Check which version of terminus you need for it.

## See Also

- `core/data-access.md`
- `core/multi-tenancy.md`
- `core/error-handling.md`
- `core/modules.md`: sharing infrastructure providers
