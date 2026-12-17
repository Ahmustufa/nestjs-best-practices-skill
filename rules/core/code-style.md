---
title: Code Style
scope: core
category: core
detect: []
---

# Code Style

Consistent typing and naming catch whole classes of bugs at compile time and keep reviews focused on behaviour. Style rules are defaults: a project's established conventions win.

## Rules

- **SHOULD** `code-style/no-any` — Don't use `any`. Use `unknown` and narrow it, or a precise type.
- **SHOULD** `code-style/explicit-return-types` — Give public methods on providers explicit return types.
- **SHOULD** `code-style/readonly-deps` — Mark constructor-injected dependencies `private readonly`.
- **SHOULD** `code-style/no-floating-promises` — Await or explicitly handle every promise. Enable `@typescript-eslint/no-floating-promises`.
- **SHOULD** `code-style/naming` — Use NestJS file suffixes (`*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.dto.ts`, `*.guard.ts`, `*.interceptor.ts`, `*.filter.ts`, `*.pipe.ts`, `*.decorator.ts`) unless the project uses a different scheme consistently.
- **CONSIDER** `code-style/split-large-files` — Split a file. Trigger: it holds more than one responsibility (for example a service doing orchestration plus mapping plus external API calls). There's no fixed line limit.
- **CONSIDER** `code-style/barrel-files` — Barrel files (`index.ts`). Trigger: the project already uses them, or a feature exposes a deliberate public API. Barrels across modules often cause circular imports and `undefined` DI tokens at startup.

## When to Deviate

- Third-party types that are genuinely `any` can stay at the boundary. Wrap them in a typed adapter instead of letting `any` spread.
- Generated code (Prisma client, GraphQL codegen) is exempt from style rules.

## Example

```typescript
// ❌
constructor(private paymentsService) {}
async process(payload: any) { this.audit.record(payload); return this.charge(payload); }

// ✅
constructor(
  private readonly payments: PaymentsService,
  private readonly audit: AuditService,
) {}

async process(payload: unknown): Promise<ChargeResult> {
  if (!isChargeRequest(payload)) throw new BadRequestException('Invalid payload');
  await this.audit.record(payload.id);
  return this.payments.charge(payload);
}
```

```json
{
  "@typescript-eslint/no-explicit-any": "error",
  "@typescript-eslint/explicit-module-boundary-types": "warn",
  "@typescript-eslint/no-floating-promises": "error"
}
```

## See Also

- `core/structure.md`: file and folder layout.
