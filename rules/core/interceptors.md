---
title: Interceptors
scope: core
category: core
detect: []
---

# Interceptors

Interceptors wrap handler execution for timing, logging, caching and response mapping. A badly placed interceptor can silently change an API contract or crash on non-HTTP contexts.

## Rules

- **MUST** `interceptors/no-contract-change` — Never add or change a response wrapper (for example `{ data, meta }`) on an existing API unless asked. It's a breaking change for every consumer.
- **MUST** `interceptors/guard-context-type` — An interceptor that calls `context.switchToHttp()` must check `context.getType() === 'http'` first if the app also serves GraphQL, RPC or WebSockets.
- **MUST** `interceptors/call-handle` — Call `next.handle()` unless you mean to short-circuit (for example a cache hit). If it isn't called, the route handler never runs.
- **SHOULD** `interceptors/app-token` — Register global interceptors that need DI with `APP_INTERCEPTOR`, not `app.useGlobalInterceptors(new ...)`.
- **SHOULD** `interceptors/no-res` — Don't combine response-mapping interceptors with `@Res()`. Once the handler writes the response itself, `map()` has no effect.
- **CONSIDER** `interceptors/envelope` — A `{ data, meta }` envelope. Trigger: a new API with no existing consumers, and the team wants one.

## When to Deviate

- If the project already has an envelope, keep using it for new endpoints rather than returning bare objects.
- Logging and timing can live in middleware or the logger (for example `nestjs-pino`'s automatic request logging) instead. Don't duplicate them in an interceptor.

## Example

```typescript
// common/interceptors/timing.interceptor.ts
@Injectable()
export class TimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(TimingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const req = context.switchToHttp().getRequest<{ method: string; url: string }>();
    const start = performance.now();

    return next.handle().pipe(
      tap({
        finalize: () =>
          this.logger.log(`${req.method} ${req.url} ${Math.round(performance.now() - start)}ms`),
      }),
    );
  }
}

// app.module.ts
providers: [{ provide: APP_INTERCEPTOR, useClass: TimingInterceptor }]
```

## See Also

- `core/logging.md`: request IDs and structured logs.
- `stacks/transport/graphql.md`: using `GqlExecutionContext` in interceptors.
