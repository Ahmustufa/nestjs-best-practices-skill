---
title: CQRS (@nestjs/cqrs)
scope: stack
category: architecture
detect: ["@nestjs/cqrs"]
---

# CQRS (@nestjs/cqrs)

CQRS separates writes (commands) from reads (queries). Business logic lives in **handlers**, which replaces core rule `services/business-logic` for modules built this way. Applied loosely, it adds ceremony without the benefits. Applied wrongly (queries that write, two handlers for one command), it produces bugs that are hard to trace.

## Rules

- **MUST** `cqrs/one-handler` — Each command and query has exactly one handler. The framework routes by class, so duplicate registrations conflict.
- **MUST** `cqrs/queries-read-only` — Query handlers never mutate state or emit domain events.
- **SHOULD** `cqrs/dispatch-from-entry` — Controllers, resolvers and message handlers build a command or query and dispatch it via `CommandBus` / `QueryBus`. They contain no business logic.
- **SHOULD** `cqrs/intent-named-commands` — Commands are immutable classes named for intent (`PlaceOrderCommand`, not `UpdateOrderCommand`), with `readonly` fields.
- **SHOULD** `cqrs/not-for-crud` — Don't force CQRS onto simple CRUD modules. Plain services alongside CQRS modules are fine.
- **CONSIDER** `cqrs/events-sagas` — Publish domain events via `EventBus` or `AggregateRoot` (with `EventPublisher.mergeObjectContext`) when other modules react to changes. Use sagas only for multi-step workflows that span aggregates.
- **CONSIDER** `cqrs/typed-results` — Recent versions of `@nestjs/cqrs` support typed results (`Command<T>`, `Query<T>`), so `execute()` returns `T` without casts. Check the docs for your version.

## When to Deviate

- The project uses CQRS only in specific modules → keep layered services elsewhere. Don't convert them.
- An existing command naming scheme (for example `CreateXCommand`) → follow it. `cqrs/intent-named-commands` is for new code.

## Example

```typescript
export class PlaceOrderCommand {
  constructor(
    public readonly customerId: string,
    public readonly items: ReadonlyArray<OrderItemInput>,
  ) {}
}

@CommandHandler(PlaceOrderCommand)
export class PlaceOrderHandler implements ICommandHandler<PlaceOrderCommand> {
  constructor(
    private readonly orders: OrdersRepository,
    private readonly publisher: EventPublisher,
  ) {}

  async execute(cmd: PlaceOrderCommand): Promise<string> {
    const order = this.publisher.mergeObjectContext(Order.place(cmd.customerId, cmd.items));
    await this.orders.save(order);
    order.commit(); // publishes OrderPlacedEvent
    return order.id;
  }
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly commands: CommandBus, private readonly queries: QueryBus) {}

  @Post()
  place(@CurrentUser() user: Principal, @Body() dto: PlaceOrderDto): Promise<string> {
    return this.commands.execute(new PlaceOrderCommand(user.id, dto.items));
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<OrderView> {
    return this.queries.execute(new GetOrderQuery(id));
  }
}
```

Register handlers in the module's `providers` and import `CqrsModule` (`CqrsModule.forRoot()` in recent versions). Check the docs for your version.

## See Also

- `core/services.md`: handlers take over the services' role
- `core/scheduling-events.md`: in-process events
- `core/testing.md`: unit-test handlers directly
