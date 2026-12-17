---
title: Validation & Serialization
scope: core
category: core
detect: []
---

# Validation & Serialization

Every byte from outside the process is untrusted. Without validation at the boundary, malformed or malicious payloads reach business logic. Without explicit output shapes, persistence fields leak to clients.

## Rules

- **MUST** `validation/validate-all-input` — Validate every external input at the boundary: body, query, route params, headers you rely on, and message or event payloads (microservices, WebSockets, queues). Use a global pipe so a new handler can't forget it.
- **MUST** `validation/unknown-props` — Strip or reject properties the DTO doesn't declare. Accepting them unchecked enables mass assignment (`{ "role": "admin" }`).
- **MUST** `validation/no-sensitive-output` — Sensitive fields (password hashes, tokens, secrets, internal flags) are never serialized, whether through an explicit response shape or a serializer that excludes them.
- **SHOULD** `validation/separate-in-out` — Keep input DTOs (`CreateUserDto`, `UpdateUserDto`) separate from response shapes (`UserResponse`). Derive update DTOs from create DTOs rather than duplicating fields.
- **SHOULD** `validation/explicit-coercion` — Query and route values arrive as strings. Convert them explicitly per field. Blanket implicit conversion has traps: `"false"` becomes `true`, and `""` becomes `0`.
- **SHOULD** `validation/dto-classes` — Define DTOs as classes (or library-generated classes), not interfaces. Interfaces disappear at runtime, so pipes and OpenAPI tooling can't see them. Runtime schema objects (Zod, Valibot or ArkType schemas passed to `{ schema }` on NestJS 12) satisfy this; there, `z.infer` types are fine.
- **SHOULD** `validation/nested-and-arrays` — Validate nested objects and array items too, and bound array lengths and string sizes.

## When to Deviate

- The project validates with a different library than the stack files cover (Valibot, ArkType, ...) → apply these principles with that library's pipe. Don't introduce class-validator or Zod.
- Internal-only message payloads that are already validated by a schema registry → it's fine to rely on that, but still reject unknown versions.

## Example

```typescript
// Library-neutral shape — see the validation stack file for the decorators/schema syntax.
// users/dto/create-user.dto.ts
export class CreateUserDto {
  email!: string;        // format: email
  password!: string;     // min 12 chars, max 128
  name?: string;         // optional, max 100
}

// users/dto/list-users.query.ts
export class ListUsersQuery {
  limit = 20;            // coerce string → int, 1..100
  active?: boolean;      // coerce only "true" | "false" — never truthiness
}

// users/dto/user.response.ts — output shape, no passwordHash
export class UserResponse {
  id!: string;
  email!: string;
  name!: string | null;
}
```

## See Also

- `stacks/validation/class-validator.md`: `ValidationPipe` options, `@Exclude()`, mapped types.
- `stacks/validation/zod.md`: `nestjs-zod`, `ZodValidationPipe`, response serialization.
- `core/controllers.md`: mapping to response shapes.
