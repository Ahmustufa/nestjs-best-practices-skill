---
title: Error Handling
scope: core
category: core
detect: []
---

# Error Handling

Unhandled exceptions leak stack traces and database errors to clients, and inconsistent error shapes break API consumers. Errors that are swallowed silently make incidents impossible to debug.

## Rules

- **MUST** `error-handling/no-internal-leaks` — Never send stack traces, internal error messages, SQL/driver errors, or file paths to clients. Unknown errors become a generic 500 response. Nest's built-in filter already does this, so only flag custom filters, `@Catch()` handlers or interceptors that forward raw error details.
- **MUST** `error-handling/log-unexpected` — Log every unexpected (non-`HttpException`) error with context: request ID, method, route, and user/tenant ID when known. Never swallow an error with an empty `catch`.
- **MUST** `error-handling/preserve-http-body` — When re-shaping an `HttpException`, keep `exception.getResponse()`. Using `exception.message` alone drops validation error details.
- **SHOULD** `error-handling/consistent-shape` — Every error response has the same shape. Follow the project's existing error shape if it has one.
- **SHOULD** `error-handling/global-filter` — Register one catch-all filter through `APP_FILTER` so it can inject dependencies (logger, config).
- **SHOULD** `error-handling/platform-agnostic` — Write filters against `HttpAdapterHost`, not Express or Fastify response objects, so they work on both platforms.
- **SHOULD** `error-handling/typed-exceptions` — Throw built-in `HttpException` subclasses or domain errors that the filter maps to status codes. Never throw a raw `Error` for an expected failure.
- **CONSIDER** `error-handling/problem-json` — Use RFC 9457 `application/problem+json` when designing a new API that has no existing error contract.

## When to Deviate

- Non-HTTP contexts (GraphQL, RPC, WebSockets) need their own error handling. The HTTP filter should check `host.getType()` and leave other contexts alone (see the transport stack files).
- ORM-specific errors (unique violation → 409, record not found → 404) are mapped in the ORM stack files, not here.

## Example

```typescript
// common/filters/all-exceptions.filter.ts
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception; // GraphQL/RPC/WS handle their own

    const { httpAdapter } = this.adapterHost;
    const ctx = host.switchToHttp();
    const request = ctx.getRequest();
    const path = httpAdapter.getRequestUrl(request);

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = isHttp
      ? exception.getResponse() // keeps validation details
      : { statusCode: status, message: 'Internal server error' };

    if (!isHttp) {
      this.logger.error(
        { requestId: request.id, method: httpAdapter.getRequestMethod(request), path },
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    httpAdapter.reply(ctx.getResponse(), body, status);
  }
}

// app.module.ts
providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }]
```

## See Also

- `stacks/orm/typeorm.md`, `stacks/orm/prisma.md`, `stacks/orm/drizzle.md`, `stacks/orm/mongoose.md`: mapping ORM errors to HTTP status codes.
- `stacks/transport/graphql.md`, `stacks/transport/microservices.md`, `stacks/transport/websockets.md`: non-HTTP error handling.
