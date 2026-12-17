---
title: NestJS 12
scope: stack
category: version
detect: ["@nestjs/core@^12"]
---

# NestJS 12

NestJS 12 ships its packages as ESM, adds first-class Standard Schema validation (Zod, Valibot, ArkType) next to class-validator, moves `@nestjs/config` to Standard Schema, and removes Terminus's legacy health indicator API. Code that is idiomatic on v11 can fail to boot or quietly behave differently here.

## Rules

- **MUST** `nest-12/node-version` — Run on Node.js 20.19+ or 22.12+; the 21.x line is unsupported. These versions unflag `require(esm)`, which lets CommonJS apps load the ESM-only Nest packages. The CLI's `nest new`/`generate`/`upgrade` need newer Node still (22.22.3+, 24.15+ or 26+). On AWS Lambda, set `NODE_OPTIONS=--experimental-require-module` for CommonJS apps.
- **MUST** `nest-12/keep-module-format` — Don't switch a CommonJS app to ESM (`"type": "module"`) as a side effect of another change. If asked to migrate: use `module`/`moduleResolution: "nodenext"`, add `.js` to relative imports, replace `__dirname` with `import.meta.dirname`, and replace `require()` with `createRequire(import.meta.url)`. Match the project's existing format in new files.
- **MUST** `nest-12/terminus-indicator-service` — Write custom health indicators with `HealthIndicatorService` (`check(key).up()/.down()`, or `.attempt(fn).withTimeout(ms)`). The legacy `HealthIndicator` base class and `HealthCheckError` are removed. Chain `.withTimeout()` rather than passing the deprecated `timeout` option.
- **MUST** `nest-12/config-standard-schema` — `ConfigModule`'s `validationSchema` accepts any Standard Schema (Zod is recommended for new projects). Joi needs v18+, with its options moved under `validationOptions.libraryOptions`.
- **MUST** `nest-12/optional-inheritance` — A subclass that redeclares its constructor must re-apply `@Optional()` to those parameters. v12 throws `UnknownDependenciesException` where v11 injected `undefined`.
- **SHOULD** `nest-12/standard-schema-validation` — In projects whose schemas are Zod, Valibot or ArkType, validate with the built-in `@Body({ schema })` + `StandardSchemaValidationPipe` for new code. Use `StandardSchemaSerializerInterceptor` + `@SerializeOptions({ schema })` for responses. See `stacks/validation/standard-schema.md`.
- **SHOULD** `nest-12/lifecycle-order` — Don't rely on the v11 order of `onModuleInit`/`onApplicationBootstrap`/shutdown hooks across modules. v12 calls them by module hierarchy level. If one provider needs another to be ready, inject it, or move the work to `onApplicationBootstrap`.
- **SHOULD** `nest-12/graphql-ws` — Use `graphql-ws` for GraphQL subscriptions (`subscriptions-transport-ws` is removed) and `graphiql` instead of `playground`. The two subscription protocols are wire-incompatible, so clients must change too.
- **SHOULD** `nest-12/nats-package` — The NATS transport uses `@nats-io/transport-node`. `StringCodec`/`JSONCodec` are gone, and custom deserializers receive the full message (`msg.json()`).
- **SHOULD** `nest-12/jest-on-esm` — Keep Jest only on Node 24.9+, where it can load the ESM-only packages; older Node fails with `ERR_REQUIRE_ASYNC_MODULE`. Otherwise use Vitest, the default for new ESM projects. Never run two test runners.
- **CONSIDER** `nest-12/error-codes` — Pass a machine-readable `errorCode` (`new BadRequestException('Password is too weak', { errorCode: 'WEAK_PASSWORD' })`). Trigger: clients branch on error type.
- **CONSIDER** `nest-12/route-conflicts` — `NestFactory.create(AppModule, { routeConflictPolicy: { duplicate: 'error', shadow: 'warn' } })` catches duplicate and shadowed routes at boot. Trigger: large or multi-team route surfaces.
- **CONSIDER** `nest-12/structured-log-params` — `ConsoleLogger` now takes structured params by default (`logger.log('User created', { userId })`). Pass IDs, never PII. Set `structuredParams: false` only if existing log parsing depends on the old format.
- **CONSIDER** `nest-12/observability` — `@nestjs/observe` is an opt-in, hosted and commercial APM that hooks Nest's lifecycle through the `instrument` option. With Fastify, `instrument` goes in the **third** `NestFactory.create` argument. For self-hosted OpenTelemetry, note that `@opentelemetry/instrumentation-nestjs-core` doesn't produce Nest spans on v12; only HTTP/DB spans appear.

## When to Deviate

- The project pins class-validator DTOs → keep `ValidationPipe`. It remains fully supported and is still the documented default. Both pipes can run side by side during an incremental move.
- Upgrading from v11 → run `nest upgrade` (`--dry-run` first). It bumps every `@nestjs/*` package and TypeScript 6, migrates webpack options to Rspack, does the GraphQL/NATS/config renames, and bumps Joi and Jest. It does **not** switch the project to ESM, Vitest or oxlint.

## Example

```typescript
// Custom health indicator — v12 API (legacy HealthIndicator is removed)
@Injectable()
export class DrizzleHealthIndicator {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly indicator: HealthIndicatorService,
  ) {}

  isHealthy(key: string) {
    return this.indicator
      .check(key)
      .attempt(() => this.db.execute(sql`select 1`))
      .withTimeout(1000);
  }
}

// Config validation — any Standard Schema
ConfigModule.forRoot({
  isGlobal: true,
  validationSchema: z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(3000),
  }),
});

// Joi on v12 — v18+, options under libraryOptions
ConfigModule.forRoot({
  validationSchema: Joi.object({ /* ... */ }),
  validationOptions: { libraryOptions: { allowUnknown: false, abortEarly: true } },
});
```

## See Also

- `stacks/validation/standard-schema.md`: Standard Schema validation and serialization.
- `stacks/version/nest-11.md`: what changed going from v10 to v11 (Express 5, Fastify 5).
- `core/health-checks.md`, `core/config.md`, `core/lifecycle.md`, `core/logging.md`.
- Official migration guide: https://docs.nestjs.com/migration-guide
