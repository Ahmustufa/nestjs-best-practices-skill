---
title: Scheduling & Events
scope: core
category: core
detect: []
---

# Scheduling & Events

Cron jobs run on every instance unless you stop them, and in-process events disappear when the process dies. Both fail quietly in production.

## Rules

- **MUST** `scheduling-events/single-runner` — In multi-instance deployments, a `@Cron()` runs on **every** instance. Use a distributed lock, a dedicated scheduler instance, or queue repeatable jobs (BullMQ) so each run happens once.
- **MUST** `scheduling-events/durable-when-critical` — If losing an event would corrupt state or break a business process, don't use in-process `@nestjs/event-emitter`. Use a queue or the transactional outbox pattern.
- **SHOULD** `scheduling-events/cron-error-handling` — Scheduled handlers catch and log their own errors. Don't rely on the framework to report them.
- **SHOULD** `scheduling-events/named-jobs` — Name cron jobs (`{ name: 'cleanup' }`) so they can be inspected or stopped through `SchedulerRegistry`.
- **SHOULD** `scheduling-events/offload-heavy-work` — Cron handlers enqueue heavy work instead of doing it inline.
- **SHOULD** `scheduling-events/typed-events` — Event payloads are classes (`OrderCreatedEvent`), not raw objects. Use dot-notation names (`order.created`).
- **SHOULD** `scheduling-events/async-listeners` — Async listeners use `@OnEvent('x', { async: true })` and handle their own errors, because a listener failure doesn't reach the emitter.
- **CONSIDER** `scheduling-events/outbox` — The outbox pattern. Trigger: events are emitted next to a DB write and must be delivered at least once.

## When to Deviate

- Single-instance apps, or apps whose scheduler runs in one dedicated worker, don't need locks.
- Fire-and-forget side effects (cache invalidation, metrics) are fine on the in-process emitter.

## Example

```typescript
@Injectable()
export class CleanupTasks {
  private readonly logger = new Logger(CleanupTasks.name);

  constructor(
    private readonly locks: DistributedLock,
    private readonly tokens: TokensService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, { name: 'cleanupExpiredTokens' })
  async cleanupExpiredTokens(): Promise<void> {
    try {
      await this.locks.runExclusive('cleanupExpiredTokens', async () => {
        const count = await this.tokens.deleteExpired();
        this.logger.log(`Deleted ${count} expired tokens`);
      });
    } catch (error) {
      this.logger.error('Token cleanup failed', error instanceof Error ? error.stack : undefined);
    }
  }
}

// typed event + async listener
export class OrderCreatedEvent {
  constructor(public readonly orderId: string) {}
}

@OnEvent('order.created', { async: true })
async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
  try { await this.notifications.orderConfirmation(event.orderId); }
  catch (error) { this.logger.error(`Notification failed for ${event.orderId}`, error instanceof Error ? error.stack : undefined); }
}
```

## See Also

- `core/performance.md`: BullMQ queues and workers.
- `stacks/transport/microservices.md`: cross-service events.
- `stacks/architecture/cqrs.md`: CQRS events and sagas.
