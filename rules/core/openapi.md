---
title: OpenAPI / Swagger
scope: core
category: core
detect: []
---

# OpenAPI / Swagger

Hand-written API docs drift from the code. Generating OpenAPI from controllers and DTOs keeps docs accurate and lets consumers generate typed clients.

## Rules

- **SHOULD** `openapi/public-apis` — Document public HTTP APIs with `@nestjs/swagger`: `@ApiTags()` on controllers, `@ApiOperation()` on handlers, typed request and response models.
- **SHOULD** `openapi/error-responses` — Document error responses (`@ApiNotFoundResponse()`, `@ApiBadRequestResponse()`, etc.) as well as success responses.
- **SHOULD** `openapi/protect-in-production` — Disable the docs UI in production, or put it behind auth. Decide via `ConfigService`, not `process.env` reads in `main.ts`.
- **SHOULD** `openapi/auth-schemes` — Declare auth schemes in `DocumentBuilder` (`addBearerAuth()`, `addApiKey()`) and mark protected routes.
- **CONSIDER** `openapi/cli-plugin` — Enable the `@nestjs/swagger` CLI plugin to infer properties from TypeScript types. Trigger: DTOs are cluttered with `@ApiProperty()` decorators.
- **CONSIDER** `openapi/hide-internal` — Use `@ApiExcludeEndpoint()` / `@ApiExcludeController()`. Trigger: an endpoint is internal (health, webhooks, admin tooling).

## When to Deviate

- GraphQL APIs publish their own schema, so this file doesn't apply to resolvers.
- Internal services consumed only by your own code may not need a docs UI. Generating the JSON spec for client generation is still worthwhile.
- Zod-based DTOs need `nestjs-zod`'s OpenAPI integration; see the Zod stack file.

## Example

```typescript
// main.ts (or configureApp)
const config = app.get(ConfigService);
if (config.get<boolean>('docs.enabled')) {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Orders API').setVersion('1.0').addBearerAuth().build(),
  );
  SwaggerModule.setup('docs', app, document);
}

// orders.controller.ts
@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  @Get(':id')
  @ApiOperation({ summary: 'Get an order by ID' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({ description: 'Order not found' })
  findOne(@Param('id') id: string): Promise<OrderResponseDto> {
    return this.orders.findOne(id);
  }
}
```

## See Also

- `stacks/validation/zod.md`: OpenAPI from Zod schemas.
- `stacks/validation/class-validator.md`: `classValidatorShim` and mapped types from `@nestjs/swagger`.
