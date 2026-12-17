---
title: Express Platform
scope: stack
category: platform
detect: ["@nestjs/platform-express"]
---

# Express Platform

Express is Nest's default adapter. NestJS 11 moved to Express 5, which changed route wildcard syntax and query parsing. Old snippets copied into v11 projects either log deprecation warnings or behave differently.

## Rules

- **MUST** `express/trust-proxy` — Behind a load balancer or reverse proxy, set `app.set('trust proxy', <hops or subnet>)`. Without it, `req.ip` is the proxy's address, so rate limiting and audit logs key on the wrong client.
- **MUST** `express/raw-body-webhooks` — For webhook signature verification (Stripe, GitHub, etc.), create the app with `{ rawBody: true }` and verify against `req.rawBody`, never the re-serialized parsed body.
- **SHOULD** `express/helmet` — `app.use(helmet())` early in `main.ts`.
- **SHOULD** `express/body-limit` — Set explicit body size limits, e.g. `app.useBodyParser('json', { limit: '1mb' })`.
- **SHOULD** `express/named-wildcards` — On NestJS 11+ (Express 5), use named wildcards in routes and `forRoutes()`: `'{*splat}'` (matches the root too) or `'*splat'`. A bare `'*'` is auto-converted with a deprecation warning. Don't write new code with it.
- **SHOULD** `express/typed-res` — When `@Res()` / `@Req()` are needed, type them with `Response` / `Request` from `express`, and use `@Res({ passthrough: true })` so interceptors still run.
- **CONSIDER** `express/query-parser` — Express 5's default query parser is `"simple"`, so `?filter[status]=open` is **not** parsed into a nested object. Set `app.set('query parser', 'extended')` only if the API relies on nested query objects.
- **CONSIDER** `express/compression` — Use `compression()` middleware only if no reverse proxy or CDN already compresses responses.
- **CONSIDER** `express/multer` — File uploads use Multer (`FileInterceptor`). Configure `limits` on `MulterModule` or per interceptor.

## When to Deviate

- NestJS 10 or earlier (Express 4) → `'*'` wildcards and the extended query parser are the defaults. `express/named-wildcards` and `express/query-parser` don't apply.

## Example

```typescript
// main.ts
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  const config = app.get(ConfigService);

  app.set('trust proxy', 1);
  app.use(helmet());
  app.useBodyParser('json', { limit: '1mb' });
  app.enableCors({ origin: config.getOrThrow<string[]>('app.corsOrigins'), credentials: true });
  app.enableShutdownHooks();

  await app.listen(config.get<number>('app.port', 3000));
}

// app.module.ts — NestJS 11+ middleware binding (NestJS 10: forRoutes('*'))
consumer.apply(RequestIdMiddleware).forRoutes('{*splat}');
```

## See Also

- `core/security-hardening.md`
- `core/middleware.md`
- `core/file-upload.md`
- `stacks/platform/fastify.md`
