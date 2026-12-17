---
title: Layered Architecture (Default)
scope: stack
category: architecture
detect: []
---

# Layered Architecture (Default)

**Detected when:** neither `@nestjs/cqrs` nor hexagonal folders (`domain/` + `application/` + `infrastructure/`, or `ports/` + `adapters/`) are present. This is the shape the core rules assume. Blurring the layers spreads business rules across controllers and queries, so they can't be tested or reused.

## Rules

- **SHOULD** `layered/flow` — Requests flow controller (or resolver or gateway) → service → data access. Each layer calls only the one below it.
- **SHOULD** `layered/logic-in-services` — Business rules (invariants, authorization on resources, orchestration) live in services. Controllers translate the transport; the data layer persists.
- **SHOULD** `layered/data-access-choice` — Follow the project: calling the ORM client (`PrismaService`, a TypeORM `Repository`, a Drizzle `db`) directly from the service is fine.
- **SHOULD** `layered/cross-module` — Another module's functionality is reached through its exported provider, by importing that module. Never import another module's repository or ORM client wrapper directly.
- **CONSIDER** `layered/custom-repository` — Extract a custom repository class when complex queries are reused across several services, or when you want to unit-test services without mocking ORM query builders.

## When to Deviate

- A module with heavy read/write asymmetry or event-driven workflows → consider `stacks/architecture/cqrs.md` for that module only.
- Domain logic that must be independent of frameworks and persistence → consider `stacks/architecture/hexagonal.md`.

## Example

```typescript
// orders.service.ts: business rule in the service, data access below it
@Injectable()
export class OrdersService {
  constructor(
    private readonly orders: OrdersRepository, // or the ORM client, per project convention
    private readonly inventory: InventoryService, // exported by InventoryModule
  ) {}

  async place(customerId: string, dto: PlaceOrderDto): Promise<Order> {
    const available = await this.inventory.reserve(dto.items);
    if (!available) throw new ConflictException('Insufficient stock');
    return this.orders.create({ customerId, items: dto.items });
  }
}

// orders.module.ts
@Module({
  imports: [InventoryModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrdersRepository],
  exports: [OrdersService],
})
export class OrdersModule {}
```

## See Also

- `core/controllers.md`, `core/services.md`, `core/modules.md`
- `core/data-access.md`
