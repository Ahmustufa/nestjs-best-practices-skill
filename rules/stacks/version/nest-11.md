---
title: NestJS 11
scope: stack
category: version
detect: ["@nestjs/core@^11"]
---

# NestJS 11

NestJS 11 moved to Express 5 and Fastify 5, a Keyv-based cache manager, and a new Terminus indicator API. Routes, middleware and cache config copied from v10-era examples often break or silently match differently.

## Rules

- **MUST** `nest-11/node-version` — Run on Node.js 20 or later.
- **MUST** `nest-11/express5-wildcards` — On Express, write named wildcards in routes and `forRoutes()`: `'{*splat}'` (also matches the root) or `'*splat'`. A bare `'*'` is legacy path-to-regexp syntax. Express 5's matcher handles optional segments and regex characters differently too, so re-test any route that used them.
- **SHOULD** `nest-11/express5-query-parser` — Express 5 parses query strings with the `simple` parser, so nested `?filter[name]=x` no longer becomes an object. If existing endpoints depend on it, set `app.set('query parser', 'extended')` explicitly. Don't silently change it on an app that doesn't.
- **SHOULD** `nest-11/cache-keyv` — `@nestjs/cache-manager` v3 uses cache-manager v6 with Keyv stores (`stores: [new KeyvRedis(url)]`), and TTLs are in milliseconds. Don't copy the old `store: redisStore` config.
- **SHOULD** `nest-11/terminus-indicator-service` — Write new custom health indicators with `HealthIndicatorService`. The `HealthIndicator` base class is deprecated, and NestJS 12 removes it.
- **SHOULD** `nest-11/shutdown-order` — Termination hooks (`onModuleDestroy`, `beforeApplicationShutdown`, `onApplicationShutdown`) run in reverse module order compared with v10. Don't depend on cross-module shutdown ordering; inject what you need to close.
- **CONSIDER** `nest-11/json-logger` — `new ConsoleLogger({ json: true })` gives structured logs without Pino or Winston. Trigger: logs go to an aggregator, and the project has no logging library yet.
- **CONSIDER** `nest-11/parse-date-pipe` — Use the built-in `ParseDatePipe` for date query/route params instead of hand-rolled parsing.
- **CONSIDER** `nest-11/plan-v12` — v12 needs Node 20.19+/22.12+, ships ESM packages and removes the legacy Terminus API. Avoid deprecated APIs in new code so the `nest upgrade` path stays mechanical.

## When to Deviate

- Fastify apps aren't affected by the Express 5 rules. Check the Fastify v5 plugin versions (`@fastify/*`) instead.

## Example

```typescript
// Middleware on every route — Express 5 named wildcard
consumer.apply(RequestIdMiddleware).forRoutes('{*splat}');

// Cache — cache-manager v6 + Keyv, TTL in ms
CacheModule.registerAsync({
  isGlobal: true,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    stores: [new KeyvRedis(config.getOrThrow('REDIS_URL'))],
    ttl: 60_000,
  }),
});
```

## See Also

- `stacks/platform/express.md`, `stacks/platform/fastify.md`
- `stacks/version/nest-12.md`: the next upgrade.
- Official migration guide: https://docs.nestjs.com/migration-guide (shows the latest major; for v10 → v11, see the v11 docs or release notes).
