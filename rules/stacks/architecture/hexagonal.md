---
title: Hexagonal / Clean Architecture
scope: stack
category: architecture
detect: []
---

# Hexagonal / Clean Architecture

**Detected when:** the source tree has `domain/` + `application/` + `infrastructure/` folders (per feature or at the top level), or `ports/` + `adapters/`. The point of this architecture is a domain that doesn't depend on frameworks or persistence. One framework import in the domain undoes it.

## Rules

- **MUST** `hexagonal/pure-domain` — `domain/` has no imports from `@nestjs/*`, ORM packages, validation libraries or transport code. No decorators on domain entities.
- **SHOULD** `hexagonal/abstract-class-ports` — Define ports (repositories, gateways to external systems) as `abstract class`es in `domain/` or `application/`. An abstract class is a runtime value, so it works as a DI token directly, with no `Symbol` or `@Inject()` needed.
- **SHOULD** `hexagonal/adapters-map` — Adapters in `infrastructure/` implement ports and map ORM or persistence models to and from domain entities. ORM types never leave the adapter.
- **SHOULD** `hexagonal/inbound-adapters` — Controllers, resolvers, gateways and message handlers are inbound adapters. They translate the request and call an application use case, never the domain repository directly.
- **SHOULD** `hexagonal/wiring-in-infrastructure` — Nest modules (`@Module`) and provider bindings live in the infrastructure layer.
- **CONSIDER** `hexagonal/plain-unit-tests` — Unit-test domain entities and use cases with plain `new` and in-memory port fakes, without `Test.createTestingModule`.

## When to Deviate

- Use-case classes in `application/` need `@Injectable()` for DI → that's acceptable in `application/`. Keep `domain/` pure.
- A simple CRUD module inside a hexagonal codebase → follow whatever the project does for its other simple modules.

## Example

```typescript
// domain/user.repository.ts: port (no Nest, no ORM)
export abstract class UserRepository {
  abstract findById(id: UserId): Promise<User | null>;
  abstract save(user: User): Promise<void>;
}

// application/rename-user.use-case.ts
@Injectable()
export class RenameUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(id: UserId, name: string): Promise<void> {
    const user = await this.users.findById(id);
    if (!user) throw new UserNotFoundError(id); // domain error, mapped by a filter
    user.rename(name); // invariant enforced in the entity
    await this.users.save(user);
  }
}

// infrastructure/prisma-user.repository.ts: adapter
@Injectable()
export class PrismaUserRepository extends UserRepository {
  constructor(private readonly prisma: PrismaService) { super(); }

  async findById(id: UserId): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id: id.value } });
    return row ? UserMapper.toDomain(row) : null;
  }

  async save(user: User): Promise<void> {
    const data = UserMapper.toPersistence(user);
    await this.prisma.user.upsert({ where: { id: data.id }, create: data, update: data });
  }
}

// infrastructure/users.module.ts: wiring
@Module({
  controllers: [UsersController],
  providers: [RenameUserUseCase, { provide: UserRepository, useClass: PrismaUserRepository }],
})
export class UsersModule {}
```

## See Also

- `core/services.md`: use cases take over the services' role
- `core/error-handling.md`: map domain errors to transport errors
- `core/custom-providers.md`: `useClass` bindings
