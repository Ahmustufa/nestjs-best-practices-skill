---
title: Microservices (Transports)
scope: stack
category: transport
detect: ["@nestjs/microservices"]
---

# Microservices (Transports)

Message brokers deliver at least once, networks drop replies, and HTTP exceptions mean nothing on a TCP, Kafka or NATS channel. Handlers that ignore this double-charge, hang forever, or swallow errors.

## Rules

- **MUST** `microservices/idempotent-handlers` — Handlers must be safe to run twice for the same message. Deduplicate on a message or business key (a processed-messages table, or unique constraints). Most brokers deliver at least once.
- **MUST** `microservices/send-timeout` — Every `client.send()` is piped through `timeout()` from RxJS. Without it, a dead consumer makes the caller wait forever.
- **MUST** `microservices/rpc-errors` — Inside message handlers, throw `RpcException` (or domain errors mapped by an RPC exception filter), not `HttpException`. Configure validation to fail with RPC errors too.
- **SHOULD** `microservices/pattern-choice` — Pick deliberately: `@MessagePattern` when the caller needs a reply, `@EventPattern` for fire-and-forget notifications. Don't use request/response just to emit an event.
- **SHOULD** `microservices/hybrid-config` — In hybrid apps, call `app.connectMicroservice(options, { inheritAppConfig: true })` so global pipes, filters and interceptors also apply to message handlers.
- **SHOULD** `microservices/shared-contracts` — Message patterns and payload types or schemas live in a shared library imported by both producer and consumer, never as copy-pasted string literals.
- **SHOULD** `microservices/health` — Health checks cover the broker connection (`MicroserviceHealthIndicator` from `@nestjs/terminus`, or a transport-specific check).
- **CONSIDER** `microservices/outbox` — When an event must not be lost if the process crashes after the database commit, use a transactional outbox (write the event in the same transaction, publish it asynchronously).

## When to Deviate

- The transport guarantees exactly-once processing end to end (rare, and verify it) → idempotency can be simpler, but document why.
- A pure fire-and-forget metrics or telemetry event → no timeout is needed, because `emit()` doesn't wait for a reply.

## Example

```typescript
// Consumer
@Controller()
export class PaymentsMessageController {
  constructor(private readonly payments: PaymentsService) {}

  @MessagePattern(PAYMENTS_CHARGE) // constant from the shared contracts lib
  charge(@Payload() cmd: ChargeCommandDto): Promise<ChargeResult> {
    return this.payments.chargeOnce(cmd.idempotencyKey, cmd); // dedupes on key
  }

  @EventPattern(ORDER_CANCELLED)
  async onOrderCancelled(@Payload() evt: OrderCancelledEvent): Promise<void> {
    await this.payments.refundIfCharged(evt.orderId); // safe to repeat
  }
}

// Producer
const result = await firstValueFrom(
  this.client.send<ChargeResult>(PAYMENTS_CHARGE, cmd).pipe(timeout(5_000)),
);
```

```typescript
// Validation errors as RPC errors
new ValidationPipe({
  whitelist: true,
  exceptionFactory: (errors) => new RpcException({ code: 'VALIDATION', errors }),
});
```

Transport options (Kafka consumer groups, RabbitMQ acks, NATS queues) differ per transport and per `@nestjs/microservices` version. Check the docs for your version.

## See Also

- `core/error-handling.md`: map domain errors per transport
- `core/scheduling-events.md`: in-process events vs. broker events
- `core/health-checks.md`
