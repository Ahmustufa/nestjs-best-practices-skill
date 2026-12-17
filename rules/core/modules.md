---
title: Modules
scope: core
category: core
detect: []
---

# Modules

Modules are Nest's unit of encapsulation. Badly scoped modules cause duplicated singletons, extra connection pools, circular dependencies and slow startup.

## Rules

- **MUST** `modules/single-infra-provider` — Provide each shared infrastructure provider (DB client, cache client, message broker client, HTTP client wrapper) in exactly one module that exports it. Other modules import that module. Listing the same class in several modules' `providers` creates one instance per module, which means duplicate connection pools and inconsistent state.
- **SHOULD** `modules/explicit-exports` — Export only what other modules need. Anything not exported is private to the module.
- **SHOULD** `modules/global-sparingly` — Use `@Global()` only for truly app-wide infrastructure (config, logging, DB client). Feature modules are never global.
- **SHOULD** `modules/for-root-for-feature` — Configurable modules follow the `forRoot()` / `forRootAsync()` / `forFeature()` naming convention.
- **CONSIDER** `modules/configurable-module-builder` — When you're writing a reusable dynamic module. `ConfigurableModuleBuilder` generates the `forRoot` / `forRootAsync` boilerplate and option typing for you.
- **CONSIDER** `modules/lazy-loading` — When cold start matters (serverless, CLI tools). Load rarely used heavy modules on demand with `LazyModuleLoader`.

## When to Deviate

- The infrastructure library ships its own Nest module (for example a `forRoot` that registers the client globally) → use it instead of writing a wrapper, but still register it only once.
- A test needs an isolated instance → override the provider in `Test.createTestingModule()` rather than re-listing it in the module.

## Example

```typescript
// database/database.module.ts — the one place the client is provided
@Global() // optional; without it, feature modules import DatabaseModule explicitly
@Module({
  providers: [DatabaseClient],
  exports: [DatabaseClient],
})
export class DatabaseModule {}

// users/users.module.ts
@Module({
  controllers: [UsersController],
  providers: [UsersService, UsersRepository], // ❌ never add DatabaseClient here
  exports: [UsersService],
})
export class UsersModule {}
```

```typescript
// Reusable configurable module
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<MailerOptions>().setClassMethodName('forRoot').build();

@Module({ providers: [MailerService], exports: [MailerService] })
export class MailerModule extends ConfigurableModuleClass {}
```

## See Also

- `core/custom-providers.md`: provider types and scopes.
- `stacks/orm/prisma.md`, `stacks/orm/typeorm.md`, `stacks/orm/drizzle.md`, `stacks/orm/mongoose.md`: how each ORM's client module should be registered.
