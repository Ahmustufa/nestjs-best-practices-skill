---
title: Multi-Tenancy
scope: core
category: core
detect: []
---

# Multi-Tenancy

In a multi-tenant app, a single unscoped query exposes one customer's data to another: a critical security and compliance failure. Isolation must be enforced centrally, and it must fail closed.

## Rules

- **MUST** `multi-tenancy/scope-every-query` — Every read and write of tenant-owned data is filtered by the tenant ID.
- **MUST** `multi-tenancy/fail-closed` — If the tenant context is missing, throw. Never query without it. Some ORMs treat `undefined` in a `where` clause as "no filter", which silently returns every tenant's rows.
- **MUST** `multi-tenancy/trusted-source` — Resolve the tenant from a verified source (a signed JWT claim, a host or subdomain mapped server-side). Never trust a client-supplied header or body field on its own.
- **SHOULD** `multi-tenancy/central-enforcement` — Enforce scoping in one place (a tenant-aware repository, an ORM extension or subscriber, or PostgreSQL row-level security) rather than remembering `tenantId` in every call.
- **SHOULD** `multi-tenancy/cls-context` — Hold tenant context in `nestjs-cls` / `AsyncLocalStorage`. A `REQUEST`-scoped provider is a fallback only, because the scope bubbles up and every dependent provider becomes per-request.
- **SHOULD** `multi-tenancy/indexes` — Index `tenantId` (usually as the leading column of composite indexes) on tenant-owned tables.
- **SHOULD** `multi-tenancy/isolation-tests` — Write tests proving that tenant A can't read or modify tenant B's records.
- **CONSIDER** `multi-tenancy/rls` — PostgreSQL row-level security with `SET LOCAL app.tenant_id` inside a transaction. Trigger: Postgres is the database and you want defence in depth.

## When to Deviate

- Database-per-tenant or schema-per-tenant designs scope by connection instead of a column. The fail-closed and trusted-source rules still apply.
- Background jobs have no request. Carry the tenant ID in the job payload and set the CLS context in the worker.

## Example

```typescript
// common/tenant/tenant-context.ts
@Injectable()
export class TenantContext {
  constructor(private readonly cls: ClsService) {}

  get tenantId(): string {
    const tenantId = this.cls.get<string | undefined>('tenantId');
    if (!tenantId) throw new UnauthorizedException('Missing tenant context');
    return tenantId;
  }
}

// Set once per request from the verified JWT (e.g. in a guard after auth)
this.cls.set('tenantId', request.user.tenantId);

// Tenant-aware repository: every query goes through tenantId
@Injectable()
export class ProductsRepository {
  constructor(private readonly db: DatabaseClient, private readonly tenant: TenantContext) {}

  findById(id: string): Promise<Product | null> {
    return this.db.products.findFirst({ id, tenantId: this.tenant.tenantId });
  }
}
```

## See Also

- `stacks/orm/prisma.md`: client extension for automatic tenant filters.
- `stacks/orm/typeorm.md`: tenant-scoped repositories and subscribers.
- `stacks/orm/drizzle.md`, `stacks/orm/mongoose.md`: tenant filters.
