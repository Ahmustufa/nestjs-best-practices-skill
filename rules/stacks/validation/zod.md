---
title: Zod (nestjs-zod)
scope: stack
category: validation
detect: [zod, nestjs-zod]
---

# Zod (nestjs-zod)

On NestJS 12+, Zod schemas can also be validated natively without nestjs-zod; see `stacks/validation/standard-schema.md`. This file covers `nestjs-zod`, the option on NestJS 10/11 and in existing nestjs-zod projects.

Zod DTOs only validate when a Zod-aware pipe runs, and Nest's default `ValidationPipe` ignores them. `z.object()` silently strips unknown keys unless you opt into rejecting them.

## Rules

- **MUST** `zod/global-pipe` — When DTOs are Zod-based, register `ZodValidationPipe` globally, preferably via `{ provide: APP_PIPE, useClass: ZodValidationPipe }`.
- **SHOULD** `zod/create-zod-dto` — Define DTOs as `class X extends createZodDto(Schema)`, so they work as Nest parameter types and in OpenAPI. Export the schema too, for reuse.
- **SHOULD** `zod/strict-public` — Use `.strict()` on request schemas for public APIs, to reject unknown keys rather than silently dropping them.
- **SHOULD** `zod/coerce-query` — Use `z.coerce.number()` / `z.coerce.date()` for query and route params, which arrive as strings. For booleans, avoid `z.coerce.boolean()` (`"false"` becomes `true`) and use an explicit transform or `z.enum(['true', 'false'])`.
- **SHOULD** `zod/env-validation` — Validate env with `ConfigModule.forRoot({ validate: (env) => EnvSchema.parse(env) })`. On NestJS 12, pass the schema directly: `validationSchema: EnvSchema`.
- **SHOULD** `zod/one-library` — Don't mix class-validator DTOs into a Zod project, or the reverse, unless the project already does so deliberately.
- **CONSIDER** `zod/response-serialization` — Use nestjs-zod's `ZodSerializerInterceptor` + `@ZodSerializerDto(ResponseDto)` to strip unlisted fields from responses, when responses currently come straight from the ORM.
- **CONSIDER** `zod/decimal-strings` — Accept money and decimals as strings validated by a regex (`z.string().regex(/^\d+(\.\d{1,2})?$/)`) rather than `z.number()`, which loses precision.
- **CONSIDER** `zod/openapi` — nestjs-zod provides OpenAPI integration. The API differs between major versions, and so does Zod v4 support, so check the nestjs-zod README for the version installed.

## When to Deviate

- NestJS 12+ project without nestjs-zod installed → use `stacks/validation/standard-schema.md` instead of adding nestjs-zod.
- Internal service-to-service APIs where forward compatibility matters → keep the default strip behaviour instead of `.strict()`.

## Example

```typescript
// app.module.ts
providers: [
  { provide: APP_PIPE, useClass: ZodValidationPipe },
  { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor }, // if using response DTOs
],

// products/dto/create-product.dto.ts
export const CreateProductSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    price: z.string().regex(/^\d+(\.\d{1,2})?$/),
  })
  .strict();
export class CreateProductDto extends createZodDto(CreateProductSchema) {}

export const ProductResponseSchema = z.object({ id: z.number(), name: z.string(), price: z.string() });
export class ProductResponseDto extends createZodDto(ProductResponseSchema) {}

// products/dto/list-products.query.ts
export const ListProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export class ListProductsQuery extends createZodDto(ListProductsQuerySchema) {}

// config/env.ts
export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().default(3000),
});
export type Env = z.infer<typeof EnvSchema>;
```

## See Also

- `core/validation.md`
- `stacks/validation/standard-schema.md`: built-in Standard Schema validation (NestJS 12+).
- `core/config.md`
- `core/openapi.md`
