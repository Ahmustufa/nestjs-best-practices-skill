---
title: Services
scope: core
category: core
detect: []
---

# Services

Services hold the application's business logic. When that logic is scattered across controllers, interceptors and repositories, it gets duplicated per transport and becomes hard to test.

## Rules

- **MUST** `services/constructor-di` — Get collaborators through constructor injection. Never `new` a provider inside a service, because that bypasses DI, lifecycle hooks and test overrides.
- **SHOULD** `services/own-business-logic` — Business rules live in services. In CQRS or hexagonal projects they live in command/query handlers or use cases instead (see the architecture stack files).
- **SHOULD** `services/no-raw-error` — Don't throw a bare `Error` for expected failures (not found, conflict, forbidden). Throw a typed exception so the filter can map it to the right status.
- **SHOULD** `services/http-exceptions-for-http-apps` — In apps that only serve HTTP, Nest's built-in exceptions (`NotFoundException`, `ConflictException`, ...) are fine to throw from services.
- **SHOULD** `services/async-await` — Use `async`/`await` consistently, and don't mix it with `.then()` chains in the same function.
- **SHOULD** `services/explicit-return-types` — Give public methods explicit return types.
- **SHOULD** `services/readonly-deps` — Mark injected dependencies `private readonly`.
- **CONSIDER** `services/domain-errors` — When the same service is reached through several transports (HTTP plus GraphQL, microservices or WebSockets). `HttpException` ties the service to HTTP. Throw domain errors (`UserNotFoundError`) and map them in a per-transport exception filter.

## When to Deviate

- The project already has a domain-error hierarchy, or consistently throws `HttpException`s → follow it.
- Trivial pass-through CRUD with no rules → a thin service is still expected. Don't skip the layer just because it's small.

## Example

```typescript
@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async findOneOrFail(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async register(dto: CreateUserDto): Promise<User> {
    if (await this.users.existsByEmail(dto.email)) {
      throw new ConflictException('Email already in use');
    }
    const passwordHash = await this.hasher.hash(dto.password);
    return this.users.create({ email: dto.email, name: dto.name, passwordHash });
  }
}
```

```typescript
// ❌ Raw Error, mixed then/await, no return type
async findOne(id: string) {
  return this.users.findById(id).then((u) => { if (!u) throw new Error('not found'); return u; });
}
```

## See Also

- `core/error-handling.md`: mapping exceptions and domain errors to responses.
- `stacks/architecture/cqrs.md`, `stacks/architecture/hexagonal.md`: where logic lives in those styles.
