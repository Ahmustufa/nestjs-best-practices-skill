---
title: Logging
scope: core
category: core
detect: []
---

# Logging

Logs are the first thing you reach for during an incident and the first thing an attacker reads after a breach. They need structure and correlation, and they must not contain sensitive data.

## Rules

- **MUST** `logging/no-sensitive-data` — Never log passwords, tokens, API keys, session cookies, or personal data (emails, names, health or payment details). Log stable IDs instead (`userId`, `orderId`).
- **SHOULD** `logging/context` — Create a `Logger` per class with the class name as context: `new Logger(UsersService.name)`.
- **SHOULD** `logging/structured` — Log structured JSON in production (`nestjs-pino`, `nest-winston`). Follow whichever logger the project already uses.
- **SHOULD** `logging/correlation-id` — Attach a request or correlation ID to every log line. Propagate it with `AsyncLocalStorage` / `nestjs-cls`, not by passing it through every method.
- **SHOULD** `logging/levels` — `error` for failures that need action, `warn` for degraded but handled states, `log` for key business events, `debug`/`verbose` for development detail.
- **SHOULD** `logging/buffer-logs` — When swapping in a custom logger, use `bufferLogs: true` plus `app.useLogger(...)` so bootstrap logs aren't lost.
- **CONSIDER** `logging/built-in-structured` — With no logging library in the project, the built-in logger can do structured output: `new ConsoleLogger({ json: true })` (NestJS 11+), and structured params `logger.log('Order placed', { orderId })` (default on NestJS 12). Trigger: logs feed an aggregator.
- **CONSIDER** `logging/redaction` — Configure logger-level redaction (for example pino `redact` paths for `req.headers.authorization`). Trigger: request or response bodies or headers are logged automatically.

## When to Deviate

- Audit logs that legally must record who did what may contain identifiers. Store them in a separate, access-controlled audit sink, not the application log.

## Example

```typescript
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly users: UsersRepository) {}

  async create(dto: CreateUserDto): Promise<User> {
    try {
      const user = await this.users.create(dto);
      this.logger.log(`User created: ${user.id}`); // ID, not email
      return user;
    } catch (error) {
      this.logger.error('Failed to create user', error instanceof Error ? error.stack : undefined);
      throw error;
    }
  }
}

// main.ts
const app = await NestFactory.create(AppModule, { bufferLogs: true });
app.useLogger(app.get(Logger)); // e.g. the nestjs-pino Logger
```

## See Also

- `core/error-handling.md`: what to log for unexpected errors.
- `core/multi-tenancy.md`: request context via CLS.
