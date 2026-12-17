---
title: Project Structure
scope: core
category: core
detect: []
---

# Project Structure

A flat `src/` stops working once there are more than a handful of features. Grouping code by domain feature makes ownership, testing and later extraction straightforward.

## Rules

- **SHOULD** `structure/feature-modules` — Group code by domain feature, with one Nest module per feature that owns its controllers, services, DTOs and data access.
- **SHOULD** `structure/follow-existing-layout` — `src/<feature>/` and `src/modules/<feature>/` are both fine. Use whichever the project already uses, and don't move existing features to match a template.
- **SHOULD** `structure/shared-code-location` — Put cross-cutting pieces (guards, filters, interceptors, decorators, pipes) in one shared place such as `src/common/`, and config in `src/config/`.
- **SHOULD** `structure/thin-app-module` — `AppModule` only imports feature modules and global infrastructure (config, database, logging). It holds no business providers.
- **SHOULD** `structure/naming-suffixes` — Name files after their role: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.dto.ts` (or `*.schemas.ts` for Standard Schema projects), `*.guard.ts`, and so on.
- **CONSIDER** `structure/barrel-files` — Only when the project already uses `index.ts` barrels. Keep barrels inside one feature. A barrel that re-exports across module boundaries easily creates circular imports, which show up as `undefined` providers at boot.

## When to Deviate

- The project follows a hexagonal or CQRS layout (detected in SKILL.md step 2) → use the layout in `stacks/architecture/hexagonal.md` or `stacks/architecture/cqrs.md` instead.
- It's a monorepo (Nx, Nest CLI workspaces) → keep the per-feature layout inside each app or lib, and put shared code in libs rather than `src/common/`.

## Example

```
src/
  common/            # guards, filters, interceptors, decorators, pipes
  config/            # config factories + env validation
  database/          # DB client module, migrations
  health/
  users/             # or modules/users/ — follow the project
    dto/
    users.controller.ts
    users.service.ts
    users.repository.ts
    users.module.ts
    users.service.spec.ts
  app.module.ts
  main.ts
```

```typescript
// ❌ Reaching into another feature's internals
import { OrdersService } from '../orders/orders.service';
@Module({ providers: [UsersService, OrdersService] }) // second OrdersService instance
export class UsersModule {}

// ✅ Import the module that exports it
@Module({ imports: [OrdersModule], providers: [UsersService] })
export class UsersModule {}
```

## See Also

- `core/modules.md`: exports, global modules, and shared infrastructure.
- `stacks/architecture/layered.md`, `stacks/architecture/hexagonal.md`, `stacks/architecture/cqrs.md`.
