---
title: Configuration
scope: core
category: core
detect: []
---

# Configuration

When `process.env` is read all over the code, a missing or malformed variable crashes at 3 a.m. on the first request that happens to need it, instead of at deploy time.

## Rules

- **MUST** `config/validate-at-startup` — Validate all environment variables when the app boots, and fail fast with a clear message. Use whichever validation library the project already has: Joi (`validationSchema`), Zod or class-validator (`validate`). On NestJS 12, `validationSchema` accepts any Standard Schema (Zod, Valibot, ArkType), and Joi needs v18+ with its options under `validationOptions.libraryOptions` (see `stacks/version/nest-12.md`).
- **MUST** `config/no-committed-secrets` — Keep `.env*` files with real values in `.gitignore`. Commit an `.env.example` without secrets.
- **SHOULD** `config/no-process-env` — Read `process.env` only inside config factories. Everything else goes through `ConfigService` or injected typed config.
- **SHOULD** `config/namespaces` — Group settings with `registerAs('db', ...)` and inject them typed with `@Inject(dbConfig.KEY) cfg: ConfigType<typeof dbConfig>`. This avoids stringly-typed keys.
- **SHOULD** `config/get-or-throw` — Use `configService.getOrThrow()` for required values rather than `get()` with a silent `undefined`.
- **CONSIDER** `config/global-and-cache` — When most modules read config, set `ConfigModule.forRoot({ isGlobal: true, cache: true })`.

## When to Deviate

- The config comes from a secrets manager or remote config service → load it in an async factory (`forRootAsync` / `load: [async () => ...]`), but still validate it before the app starts listening.
- Serverless with many short-lived instances → keep validation, but make it cheap and synchronous.

## Example

```typescript
// config/env.validation.ts — neutral shape; implement with the project's validator
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);        // Zod; or Joi/class-validator equivalent
  if (!result.success) {
    throw new Error(`Invalid environment:\n${formatIssues(result.error)}`);
  }
  return result.data;
}

// config/db.config.ts
export const dbConfig = registerAs('db', () => ({
  url: process.env.DATABASE_URL!,               // only place process.env is read
  poolSize: Number(process.env.DB_POOL_SIZE ?? 10),
}));

// app.module.ts
ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv, load: [dbConfig] });

// consumer
constructor(@Inject(dbConfig.KEY) private readonly db: ConfigType<typeof dbConfig>) {}
```

## See Also

- `stacks/validation/zod.md`, `stacks/validation/class-validator.md`: env validation with each library.
- `core/security-hardening.md`: CORS origins and secrets.
