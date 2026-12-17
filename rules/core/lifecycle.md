---
title: Lifecycle Events
scope: core
category: core
detect: []
---

# Lifecycle Events

Without lifecycle management, connections leak, in-flight jobs are dropped on deploy, and graceful shutdown silently doesn't happen.

## Hook Order

```
onModuleInit → onApplicationBootstrap → (running) → onModuleDestroy → beforeApplicationShutdown → onApplicationShutdown
```

All hooks can be `async`. Nest awaits them in order.

## Rules

- **MUST** `lifecycle/shutdown-hooks-when-cleanup` — Call `app.enableShutdownHooks()` whenever any provider relies on `onModuleDestroy`, `beforeApplicationShutdown` or `onApplicationShutdown` for cleanup (DB disconnect, queue drain, flushing logs). Without it, these hooks never run on SIGTERM.
- **SHOULD** `lifecycle/enable-shutdown-hooks` — Call `app.enableShutdownHooks()` in `main.ts` for any deployed service.
- **SHOULD** `lifecycle/init-in-hooks` — Do async initialization (connecting, warming caches) in `onModuleInit`, not in constructors.
- **SHOULD** `lifecycle/drain-before-close` — Stop accepting work in `beforeApplicationShutdown` and release resources in `onApplicationShutdown`.
- **SHOULD** `lifecycle/no-cross-module-order` — Don't depend on hook order *across* modules. NestJS 11 reversed the termination-hook order, and NestJS 12 calls hooks by module hierarchy level. If provider A needs B ready (or still open), inject B so DI ordering guarantees it.
- **CONSIDER** `lifecycle/keep-alive-timeout` — Set the HTTP server's `keepAliveTimeout` above the load balancer's idle timeout. Trigger: the app runs behind an ALB, NGINX or similar, which otherwise causes intermittent 502s.

## When to Deviate

- In test suites with many workers, shutdown-hook signal listeners pile up. Skip `enableShutdownHooks()` in tests and call `await app.close()` in `afterAll()` instead.
- Serverless handlers may not receive SIGTERM. Clean up per-invocation, or rely on the platform's lifecycle.

## Example

```typescript
@Injectable()
export class QueueConsumer implements OnModuleInit, BeforeApplicationShutdown {
  constructor(private readonly worker: WorkerClient) {}

  async onModuleInit(): Promise<void> {
    await this.worker.start();
  }

  async beforeApplicationShutdown(signal?: string): Promise<void> {
    await this.worker.drain(); // finish in-flight jobs before connections close
  }
}

// main.ts
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
await app.listen(port);
```

## See Also

- `stacks/orm/prisma.md`, `stacks/orm/typeorm.md`: connection cleanup.
- `core/testing.md`: closing the app in e2e tests.
