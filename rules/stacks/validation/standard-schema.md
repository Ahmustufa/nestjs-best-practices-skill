---
title: Standard Schema (built-in, NestJS 12+)
scope: stack
category: validation
detect: ["@nestjs/core@^12 + (zod | valibot | arktype)"]
---

# Standard Schema (built-in, NestJS 12+)

NestJS 12 validates Zod, Valibot and ArkType schemas natively. The schema is attached in the param decorator (`@Body({ schema })`), and `StandardSchemaValidationPipe` enforces it. Without the pipe, the schema option is just metadata and nothing is validated.

## Rules

- **MUST** `standard-schema/register-pipe` — Register `StandardSchemaValidationPipe` globally (`app.useGlobalPipes(...)` or `APP_PIPE`) whenever any handler uses `{ schema }`. The decorator option alone does nothing.
- **MUST** `standard-schema/custom-decorators` — If custom param decorators take a `schema` (for example `@TenantId({ schema: z.uuid() })`), set `validateCustomDecorators: true`. They're skipped otherwise.
- **SHOULD** `standard-schema/unknown-keys` — The schema decides what happens to unknown keys, not the pipe: `z.object()` strips them, `z.strictObject()` rejects them, `z.looseObject()` keeps them. Use strict objects for public request bodies.
- **SHOULD** `standard-schema/output-types` — The handler receives the schema's **output** (coerced, defaulted). Type the parameter as `z.infer<typeof schema>` (Valibot `v.InferOutput`, ArkType `.infer`). With `transform: false`, it receives the input instead.
- **SHOULD** `standard-schema/response-schemas` — Use `StandardSchemaSerializerInterceptor` + `@SerializeOptions({ schema })` as a response allowlist. For array responses, pass the **item** schema; it's applied per element. A response that fails the schema becomes a 500, so treat it as a bug, and match field types to the real columns (a `serial` id is `z.number().int()`, not `z.uuid()`).
- **SHOULD** `standard-schema/existing-library` — In a project already on `nestjs-zod`, don't rewrite working DTOs. Use the built-in pipe for new modules only when the team agrees, or migrate module by module.
- **CONSIDER** `standard-schema/error-shape` — Use `exceptionFactory` to match the project's error format. Return `WsException`/`RpcException` for gateways and microservices.
- **CONSIDER** `standard-schema/side-by-side` — `ValidationPipe` (class DTOs) and `StandardSchemaValidationPipe` (schema params) can both be registered: each only handles its own kind. Trigger: migrating incrementally from class-validator.

## When to Deviate

- NestJS 10/11 → there is no built-in pipe. Use `stacks/validation/zod.md` (nestjs-zod).
- The project standardizes on class-validator → keep `ValidationPipe`. It's still fully supported.

## Example

```typescript
// users/users.schemas.ts
export const createUserSchema = z.strictObject({
  email: z.email(),
  password: z.string().min(8),
  displayName: z.string().max(50).optional(),
});
export type CreateUser = z.infer<typeof createUserSchema>;

// id type must match the column: z.uuid() for uuid PKs, z.number().int() for serial
export const userResponseSchema = z.object({ id: z.uuid(), email: z.email(), displayName: z.string().optional() });

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// users/users.controller.ts
@Controller('users')
@UseInterceptors(StandardSchemaSerializerInterceptor)
@SerializeOptions({ schema: userResponseSchema })
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  create(@Body({ schema: createUserSchema }) body: CreateUser) {
    return this.users.create(body);
  }

  @Get()
  findAll(@Query({ schema: listUsersQuerySchema }) query: z.infer<typeof listUsersQuerySchema>) {
    return this.users.findAll(query);
  }
}

// main.ts
app.useGlobalPipes(new StandardSchemaValidationPipe());
```

## See Also

- `core/validation.md`
- `stacks/version/nest-12.md`
- `stacks/validation/zod.md`: nestjs-zod, for NestJS 10/11 or existing nestjs-zod projects.
