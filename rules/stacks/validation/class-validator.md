---
title: class-validator / class-transformer
scope: stack
category: validation
detect: [class-validator]
---

# class-validator / class-transformer

DTO decorators do nothing without a global `ValidationPipe`. Nested objects are silently skipped unless `@ValidateNested()` is combined with `@Type()`, and implicit conversion turns query-string surprises into wrong values.

## Rules

- **MUST** `class-validator/global-pipe` — Register `ValidationPipe` globally, via `APP_PIPE` (when it needs DI) or `app.useGlobalPipes()` (in which case e2e tests must apply the same setup).
- **MUST** `class-validator/nested` — Nested objects and arrays of objects need both `@ValidateNested()` and `@Type(() => Child)`. Without `@Type`, the nested properties are never validated.
- **SHOULD** `class-validator/whitelist` — Enable `whitelist: true` and `forbidNonWhitelisted: true`, so unknown properties are rejected rather than passed through.
- **SHOULD** `class-validator/transform` — Enable `transform: true`, so handlers receive DTO instances and typed primitives.
- **SHOULD** `class-validator/explicit-conversion` — Prefer an explicit `@Type(() => Number)` or `@Transform()` on query and param DTOs over `enableImplicitConversion: true`. Implicit conversion turns `"false"` into `true` and `""` into `0`.
- **SHOULD** `class-validator/mapped-types-source` — Import `PartialType`, `PickType`, `OmitType` and `IntersectionType` from `@nestjs/swagger` when the project uses Swagger (this keeps the OpenAPI metadata), otherwise from `@nestjs/mapped-types`.
- **SHOULD** `class-validator/each` — Validate array elements with `{ each: true }`, e.g. `@IsString({ each: true })`.
- **CONSIDER** `class-validator/serializer` — Use `ClassSerializerInterceptor` with `@Exclude()` / `@Expose()` and `@SerializeOptions({ groups })` for role-based output, when the project returns class instances. It only works on class instances, not plain objects.
- **CONSIDER** `class-validator/env-validation` — Validate env vars with a class + `validateSync` in `ConfigModule.forRoot({ validate })`, if the project doesn't already use Joi or Zod for that.
- **CONSIDER** `class-validator/custom-decorators` — Set `validateCustomDecorators: true` when pipes must validate values from custom param decorators.

## When to Deviate

- The project already relies on `enableImplicitConversion: true` throughout → keep it, but add an explicit `@Transform` for boolean query params.

## Example

```typescript
// main.ts (or APP_PIPE provider)
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

// dto/create-order.dto.ts
export class OrderItemDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) quantity: number;
}

export class CreateOrderDto {
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  @ArrayMinSize(1)
  items: OrderItemDto[];

  @IsOptional() @IsString() @MaxLength(500)
  note?: string;
}

export class UpdateOrderDto extends PartialType(CreateOrderDto) {}

// dto/list-orders.query.ts
export class ListOrdersQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  archived = false;
}
```

## See Also

- `core/validation.md`
- `core/config.md`
- `core/openapi.md`
