---
title: Performance & Scalability
scope: core
category: core
detect: []
---

# Performance & Scalability

Most NestJS latency problems come from blocking the event loop, N+1 queries, or repeatedly recomputing expensive reads. Fix those, measured, before reaching for architectural changes.

## Rules

- **SHOULD** `performance/measure-first` — Profile or trace (APM, `clinic`, query logs) before optimizing, and state the bottleneck you're fixing.
- **SHOULD** `performance/no-blocking` — Never do CPU-heavy work (image processing, large JSON or CSV parsing, crypto in a loop) in a request handler. Move it to a queue worker or `worker_threads`.
- **SHOULD** `performance/queues` — Use `@nestjs/bullmq` for slow or retryable work (emails, webhooks, reports). Processors extend `WorkerHost`.
- **CONSIDER** `performance/cache` — Cache expensive repeated reads with `@nestjs/cache-manager`. Trigger: a measured hot read path. From NestJS 11 (`@nestjs/cache-manager` v3), stores are Keyv-based. On NestJS 10, use cache-manager v5 stores. TTLs are in **milliseconds** in both. See `stacks/version/`.
- **CONSIDER** `performance/fastify` — The Fastify adapter. Trigger: a new high-throughput service. It isn't a reason on its own to migrate an existing Express app.
- **CONSIDER** `performance/compression-at-proxy` — Do response compression at the reverse proxy or CDN rather than in Node. Trigger: one is in front of the app.
- **CONSIDER** `performance/serverless-cache-app` — Cache the bootstrapped app instance across invocations and lazy-load heavy modules (`LazyModuleLoader`). Trigger: deploying to serverless.

## When to Deviate

- Internal tools with low traffic rarely need caches or queues. Prefer simplicity.
- Cache invalidation must be designed with the data owner. Don't cache tenant-scoped data under keys that omit the tenant ID.

## Example

```typescript
// Queue producer
@Injectable()
export class EmailService {
  constructor(@InjectQueue('email') private readonly queue: Queue) {}

  async sendWelcome(userId: string): Promise<void> {
    await this.queue.add('welcome', { userId }, { attempts: 3, backoff: { type: 'exponential', delay: 1000 } });
  }
}

// Queue worker (@nestjs/bullmq)
@Processor('email')
export class EmailProcessor extends WorkerHost {
  async process(job: Job<{ userId: string }>): Promise<void> {
    if (job.name === 'welcome') await this.mailer.sendWelcome(job.data.userId);
  }
}

// Cache (@nestjs/cache-manager v3, Keyv store)
CacheModule.registerAsync({
  isGlobal: true,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    stores: [new KeyvRedis(config.getOrThrow<string>('REDIS_URL'))],
    ttl: 60_000, // ms
  }),
});
```

## See Also

- `stacks/platform/fastify.md`: Fastify adapter specifics.
- The ORM stack files: N+1 avoidance and query tuning.
- `core/scheduling-events.md`: queues for scheduled work.
