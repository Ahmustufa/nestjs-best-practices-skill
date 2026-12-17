---
title: Middleware
scope: core
category: core
detect: []
---

# Middleware

Middleware runs before guards, interceptors and pipes. A middleware that never calls `next()` hangs the request, and one that does authorization runs before Nest knows which handler will be called.

## Rules

- **MUST** `middleware/call-next` — Every code path either calls `next()` (or `next(err)`) or ends the response. Otherwise the request hangs until the client times out.
- **SHOULD** `middleware/functional-when-no-di` — Use a plain function when the middleware needs no injected dependencies, and an `@Injectable()` class implementing `NestMiddleware` when it does.
- **SHOULD** `middleware/register-in-configure` — Register middleware through `NestModule.configure()` with `MiddlewareConsumer`. It can't be listed in `@Module()`. `app.use()` middleware has no access to DI.
- **SHOULD** `middleware/no-authz` — Don't do authorization in middleware. It has no `ExecutionContext` and can't read handler metadata (`@Public()`, roles). Use guards. Middleware may *attach* identity, such as parsing a token onto the request.
- **SHOULD** `middleware/scope-routes` — Bind middleware to the routes or controllers that need it, and `.exclude()` health and metrics routes from heavy middleware.

## When to Deviate

- The project already uses `app.use()` for third-party middleware that needs no DI (helmet, compression, cookie parser) → keep it there.
- Wildcard route syntax depends on the platform and NestJS version. Check `stacks/platform/express.md` (NestJS 11+ / Express 5 named wildcards vs. NestJS 10 / Express 4 `'*'`) or `stacks/platform/fastify.md` before writing `forRoutes()` patterns.

## Example

```typescript
// common/middleware/request-id.middleware.ts — class-based because it needs DI
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  constructor(private readonly ids: IdGenerator) {}

  use(req: { headers: Record<string, string | undefined>; id?: string }, _res: unknown, next: () => void): void {
    req.id = req.headers['x-request-id'] ?? this.ids.next();
    next(); // ✅ always reached
  }
}

// app.module.ts
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(RequestIdMiddleware)
      .exclude({ path: 'health', method: RequestMethod.GET })
      .forRoutes(UsersController, OrdersController); // or a path pattern — see platform stack file
  }
}
```

## See Also

- `stacks/platform/express.md`: NestJS 11 / Express 5 wildcard syntax and Express middleware.
- `stacks/platform/fastify.md`: middleware receives raw Node `req`/`res`, plus hooks vs middleware.
- `core/auth.md`: guards for authentication and authorization.
