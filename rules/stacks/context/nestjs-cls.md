---
title: Request Context (nestjs-cls)
scope: stack
category: context
detect: [nestjs-cls]
---

# Request Context (nestjs-cls)

`nestjs-cls` carries per-request state (tenant, user, request ID) through async calls without REQUEST-scoped providers. When it's mounted wrong, `cls.get()` quietly returns `undefined`, and tenant filters built on it stop filtering.

## Rules

- **MUST** `nestjs-cls/fail-closed-access` — Read security-relevant values (tenant ID, user ID) through one accessor that throws when the value is missing, never with scattered `cls.get('tenantId')` calls that can return `undefined`. A missing tenant inside a request is a wiring bug, so surface it as an error (500, or 401 if it means the caller is unauthenticated), never as an unfiltered query.
- **MUST** `nestjs-cls/set-from-verified-source` — Set tenant and user values only after authentication, from the verified principal (in a guard or the `setup` callback reading `req.user`). Never set them from raw client headers.
- **SHOULD** `nestjs-cls/register-once` — Register `ClsModule.forRoot({ global: true, ... })` once in `AppModule`, and choose one mount point. The middleware mount (`middleware: { mount: true }`) covers HTTP. Use the guard or interceptor mount, or `cls.run()`, for contexts middleware doesn't reach (microservices, WebSockets, queue workers, cron jobs).
- **SHOULD** `nestjs-cls/typed-store` — Declare the store shape (`interface AppClsStore extends ClsStore { tenantId?: string; userId?: string }`) and inject `ClsService<AppClsStore>`, so keys aren't stringly typed.
- **SHOULD** `nestjs-cls/background-work` — Jobs, cron handlers and event listeners run outside a request. Wrap them in `cls.run()` and set the context explicitly from the job payload.
- **CONSIDER** `nestjs-cls/request-id` — Use `generateId: true` (with `idGenerator` reading an incoming `x-request-id`) for log correlation. Trigger: logs need a correlation ID.

## When to Deviate

- On Fastify, check which mount the installed `nestjs-cls` version recommends. Middleware mounting works differently than on Express, so see the library README for your version.

## Example

```typescript
// common/context/app-context.ts
export interface AppClsStore extends ClsStore {
  tenantId?: string;
}

@Injectable()
export class AppContext {
  constructor(private readonly cls: ClsService<AppClsStore>) {}

  get tenantId(): string {
    const tenantId = this.cls.get('tenantId');
    if (!tenantId) throw new InternalServerErrorException('Tenant context not set');
    return tenantId;
  }
}

// auth/tenant.guard.ts — runs after the auth guard, so req.user is verified
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly cls: ClsService<AppClsStore>) {}

  canActivate(ctx: ExecutionContext): boolean {
    const tenantId = ctx.switchToHttp().getRequest().user?.tenantId;
    if (!tenantId) throw new UnauthorizedException();
    this.cls.set('tenantId', tenantId);
    return true;
  }
}

// app.module.ts
ClsModule.forRoot({ global: true, middleware: { mount: true, generateId: true } }),
```

## See Also

- `core/multi-tenancy.md`, `core/logging.md`, `core/custom-providers.md`
