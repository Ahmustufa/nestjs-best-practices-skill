---
title: NestJS 10
scope: stack
category: version
detect: ["@nestjs/core@^10"]
---

# NestJS 10

Many best-practice examples online, including other files in this skill, use APIs added in v11 or v12. On a v10 project those examples don't compile, or they pull in package majors that need a newer Nest. Write code for the version that's installed.

## Rules

- **MUST** `nest-10/no-newer-apis` — Don't use APIs from later majors:
  - `StandardSchemaValidationPipe`, `@Body({ schema })` and `StandardSchemaSerializerInterceptor` (v12)
  - `HealthIndicatorService` (Terminus v11+)
  - `ParseDatePipe` and `ConsoleLogger({ json: true })` (v11)
  - the `instrument` option (v11.1.4+)

  Use the equivalents below.
- **MUST** `nest-10/matching-package-majors` — Keep `@nestjs/*` packages on majors compatible with v10 (`@nestjs/terminus` v10, `@nestjs/cache-manager` v2, `@nestjs/config` v3, etc.). Adding a package at `latest` can pull in a v11/v12 peer and break install or DI.
- **SHOULD** `nest-10/zod-via-library` — There's no built-in Standard Schema pipe on v10. For Zod, use `nestjs-zod` (`createZodDto` + `ZodValidationPipe`), at a version that supports Nest 10.
- **SHOULD** `nest-10/terminus-legacy` — Custom health indicators extend `HealthIndicator` and throw `HealthCheckError`. That's correct for v10, but keep it isolated, because v12 removes it.
- **SHOULD** `nest-10/express4-wildcards` — Express 4 uses `'*'` wildcards in routes and `forRoutes('*')`. Don't write Express 5 syntax (`'{*splat}'`) here.
- **SHOULD** `nest-10/cache-manager-v5` — `@nestjs/cache-manager` v2 uses cache-manager v5. Store config follows the cache-manager v5 store packages, and TTLs are in milliseconds.
- **CONSIDER** `nest-10/swc-builder` — `nest start -b swc` (with `@swc/cli` + `@swc/core`) speeds up builds considerably. Trigger: slow dev reloads.
- **CONSIDER** `nest-10/plan-upgrade` — Check NestJS's current support policy for v10 and plan the move to v11 (Node 20+, Express 5, Fastify 5) before v12. Version jumps are easier one major at a time.

## When to Deviate

- The user explicitly asks for an upgrade → follow `nest-11.md`, then `nest-12.md`, one major at a time, with tests green between steps.

## Example

```typescript
// Custom health indicator — v10 / Terminus v10 API
@Injectable()
export class DrizzleHealthIndicator extends HealthIndicator {
  constructor(@Inject(DB) private readonly db: Database) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      await this.db.execute(sql`select 1`);
      return this.getStatus(key, true);
    } catch (error) {
      throw new HealthCheckError('Database check failed', this.getStatus(key, false));
    }
  }
}
```

## See Also

- `stacks/version/nest-11.md`, `stacks/version/nest-12.md`
- `stacks/validation/zod.md`: nestjs-zod setup.
