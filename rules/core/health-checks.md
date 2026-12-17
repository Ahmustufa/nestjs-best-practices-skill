---
title: Health Checks
scope: core
category: core
detect: []
---

# Health Checks

Orchestrators and load balancers decide whether to restart a pod or send it traffic based on health endpoints. A wrongly designed probe turns a brief database blip into a cluster-wide restart loop.

## Rules

- **MUST** `health-checks/liveness-no-deps` — The liveness probe checks only that the process can respond (and optionally heap/event-loop health). It must not check the database, cache, broker or other services. If it does, one dependency outage makes Kubernetes restart every pod at once.
- **SHOULD** `health-checks/split-probes` — Expose separate liveness and readiness endpoints when running under an orchestrator. Readiness checks the dependencies needed to serve traffic.
- **SHOULD** `health-checks/terminus` — Use `@nestjs/terminus` with its built-in indicators instead of hand-rolled checks.
- **SHOULD** `health-checks/unguarded` — Exclude health endpoints from auth guards (for example `@Public()`, when a global guard exists), rate limiting and, if needed, the global prefix.
- **SHOULD** `health-checks/lightweight` — Checks are cheap pings with timeouts. No expensive queries.
- **CONSIDER** `health-checks/startup-probe` — A startup probe or longer `initialDelaySeconds`. Trigger: slow boots (migrations, cache warm-up).

## When to Deviate

- A single `/health` endpoint is fine for a plain load balancer with no restart behaviour. Make it a readiness-style check.
- Which indicator to use depends on the ORM: `TypeOrmHealthIndicator`, `PrismaHealthIndicator`, `MongooseHealthIndicator`, or a custom indicator for Drizzle and other clients.
- The custom-indicator API depends on the version: `HealthIndicatorService` on Terminus v11+ (the legacy `HealthIndicator`/`HealthCheckError` API is removed in NestJS 12), the `HealthIndicator` base class on NestJS 10. See `stacks/version/`.

## Example

```typescript
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly memory: MemoryHealthIndicator,
    private readonly db: DatabaseHealthIndicator, // ORM-specific, see stack file
  ) {}

  @Public()
  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([() => this.memory.checkHeap('heap', 512 * 1024 * 1024)]);
  }

  @Public()
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([() => this.db.pingCheck('database')]); // set a timeout: see stacks/version/ for your version's API
  }
}
```

```yaml
livenessProbe:  { httpGet: { path: /health/live,  port: 3000 }, periodSeconds: 15 }
readinessProbe: { httpGet: { path: /health/ready, port: 3000 }, periodSeconds: 10 }
```

## See Also

- `stacks/version/nest-10.md`, `nest-11.md`, `nest-12.md`: indicator API per version.
- `stacks/orm/typeorm.md`, `stacks/orm/prisma.md`, `stacks/orm/drizzle.md`, `stacks/orm/mongoose.md`: database health indicators.
