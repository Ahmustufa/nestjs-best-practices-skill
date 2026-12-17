---
title: Security Hardening
scope: core
category: core
detect: []
---

# Security Hardening

Open CORS, brute-forceable login endpoints, missing headers and unbounded request bodies are the most common holes in production NestJS APIs.

## Rules

- **MUST** `security-hardening/cors-credentials` — Never combine `credentials: true` with a wildcard or a reflected-any origin (`origin: true`, or a callback that echoes back every origin).
- **MUST** `security-hardening/rate-limit-auth` — Rate-limit login, registration, password reset, OTP and token-refresh endpoints more strictly than the rest of the API.
- **MUST** `security-hardening/auth-cookie-flags` — Cookies that carry auth state are `httpOnly`, `secure` (outside local dev) and have an explicit `sameSite`.
- **SHOULD** `security-hardening/security-headers` — Set security headers with helmet (or the platform's equivalent) early in bootstrap.
- **SHOULD** `security-hardening/cors-allowlist` — Read allowed origins from config as an explicit list.
- **SHOULD** `security-hardening/global-throttling` — Apply `ThrottlerGuard` as an `APP_GUARD`, with `@Throttle()` / `@SkipThrottle()` for exceptions.
- **SHOULD** `security-hardening/shared-throttle-store` — When running more than one instance, back the throttler with a shared store such as Redis. Otherwise each instance has its own limit.
- **SHOULD** `security-hardening/body-limits` — Set request body size limits explicitly, with larger limits only on routes that need them, such as uploads.
- **CONSIDER** `security-hardening/csrf` — Add CSRF protection when auth relies on cookies the browser sends automatically. Pure `Authorization: Bearer` APIs don't need it.

## When to Deviate

- An API gateway, CDN or ingress already sets security headers, CORS or rate limits → don't duplicate them in the app. Record where they're enforced, and keep `rate-limit-auth` if the gateway's limits are global only.
- Server-to-server API with no browser clients → CORS can stay disabled.

## Example

```typescript
// app.module.ts — current @nestjs/throttler syntax (ttl in milliseconds)
ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 100 }]),
providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],

// auth/auth.controller.ts — stricter limit on credential endpoints
@Throttle({ default: { ttl: 60_000, limit: 5 } })
@Public()
@Post('login')
login(@Body() dto: LoginDto): Promise<TokenResponse> { ... }

// main.ts — platform-specific header/compression registration lives in the platform stack file
app.enableCors({
  origin: config.getOrThrow<string[]>('http.corsOrigins'),
  credentials: true,
});
```

## See Also

- `stacks/platform/express.md`: `helmet`, body-parser limits, cookies.
- `stacks/platform/fastify.md`: `@fastify/helmet`, `bodyLimit`, `@fastify/cookie`.
- `core/auth.md`: authentication and authorization rules.
