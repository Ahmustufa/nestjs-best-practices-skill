---
title: Fastify Platform
scope: stack
category: platform
detect: ["@nestjs/platform-fastify"]
---

# Fastify Platform

Fastify is faster, but it isn't a drop-in for Express. Express middleware, Multer and `helmet` don't work as-is, and Fastify listens on `localhost` by default, which makes the app unreachable inside a container.

## Rules

- **MUST** `fastify/listen-all-interfaces` — In containers or VMs, listen on `'0.0.0.0'`: `app.listen(port, '0.0.0.0')`.
- **MUST** `fastify/plugins-not-express` — Use Fastify plugins, not Express middleware:
  - `@fastify/helmet` instead of `helmet`
  - `@fastify/compress` instead of `compression`
  - `@fastify/cookie` instead of `cookie-parser`
  - `@fastify/multipart` instead of Multer

  Register them with `await app.register(...)`.
- **MUST** `fastify/no-multer` — `FileInterceptor` / `FilesInterceptor` from `@nestjs/platform-express` don't work on Fastify. Handle uploads with `@fastify/multipart`, through a custom interceptor or decorator or a maintained adapter library.
- **MUST** `fastify/trust-proxy` — Behind a load balancer, pass `new FastifyAdapter({ trustProxy: true })` (or a hop count or subnet), so `req.ip` is the real client.
- **SHOULD** `fastify/typed-adapter` — Create the app as `NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({...}))`.
- **SHOULD** `fastify/body-limit` — Set `bodyLimit` on the adapter explicitly (in bytes).
- **SHOULD** `fastify/raw-middleware` — Nest middleware on Fastify receives the raw Node `req`/`res` (`IncomingMessage` / `ServerResponse`), not `FastifyRequest` / `FastifyReply`. Don't use Express-specific APIs (`res.status().json()`) there.
- **SHOULD** `fastify/typed-reply` — When `@Res()` is required, use `@Res({ passthrough: true }) reply: FastifyReply`.
- **CONSIDER** `fastify/swagger-csp` — `@fastify/helmet`'s default Content-Security-Policy can block Swagger UI. Adjust `contentSecurityPolicy` for the docs route rather than disabling CSP globally.

## When to Deviate

- Bare-metal or dev-only runs where binding to localhost is intended → `fastify/listen-all-interfaces` doesn't apply.

## Example

```typescript
// main.ts
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ trustProxy: true, bodyLimit: 1_048_576 }),
  );
  const config = app.get(ConfigService);

  await app.register(helmet);   // from '@fastify/helmet'
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024 } }); // '@fastify/multipart'
  app.enableCors({ origin: config.getOrThrow<string[]>('app.corsOrigins'), credentials: true });
  app.enableShutdownHooks();

  await app.listen(config.get<number>('app.port', 3000), '0.0.0.0');
}

// Setting a cookie
@Post('login')
login(@Body() dto: LoginDto, @Res({ passthrough: true }) reply: FastifyReply): Promise<TokenResponse> {
  reply.setCookie('refresh', token, { httpOnly: true, secure: true, sameSite: 'strict' }); // @fastify/cookie
  return this.auth.login(dto);
}
```

## See Also

- `core/security-hardening.md`
- `core/middleware.md`
- `core/file-upload.md`
- `core/performance.md`
- `stacks/platform/express.md`
