---
title: Custom Decorators
scope: core
category: core
detect: []
---

# Custom Decorators

Custom decorators remove repeated `req.user` plumbing and pile-ups of stacked decorators. A param decorator that assumes HTTP, though, breaks as soon as the handler is called from GraphQL, WebSockets or a message queue.

## Rules

- **SHOULD** `custom-decorators/param-decorators` — Pull request data (current user, tenant, request ID) out with `createParamDecorator()` rather than injecting `@Req()` into handlers.
- **SHOULD** `custom-decorators/transport-aware` — A param decorator that may run under more than one transport checks `ctx.getType()` and reads from the right place (`switchToHttp()`, `switchToWs()`, `switchToRpc()`, or `GqlExecutionContext.create(ctx)` for GraphQL).
- **SHOULD** `custom-decorators/compose` — Combine decorators that always appear together (guards + metadata + OpenAPI) into one with `applyDecorators()`.
- **CONSIDER** `custom-decorators/typed-metadata` — On NestJS 10+, when you add new metadata decorators. `Reflector.createDecorator<T>()` gives you a typed decorator and a matching `reflector.get(Decorator, ...)` lookup, with no string keys.

## When to Deviate

- The app only ever serves HTTP and existing decorators use `switchToHttp()` directly → follow that. Add the transport switch when a second transport arrives.
- The project already defines `@Public()` / `@Roles()` with `SetMetadata` → keep them. Don't migrate just for style.

## Example

```typescript
// common/decorators/current-user.decorator.ts
export const CurrentUser = createParamDecorator(
  (field: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    let user: AuthUser | undefined;
    switch (ctx.getType<'http' | 'ws' | 'rpc' | 'graphql'>()) {
      case 'graphql':
        user = GqlExecutionContext.create(ctx).getContext().req.user;
        break;
      case 'ws':
        user = ctx.switchToWs().getClient().data.user;
        break;
      default:
        user = ctx.switchToHttp().getRequest().user;
    }
    return field ? user?.[field] : user;
  },
);

// common/decorators/roles.decorator.ts (Nest 10+)
export const Roles = Reflector.createDecorator<Role[]>();

// common/decorators/auth.decorator.ts
export function Auth(...roles: Role[]) {
  return applyDecorators(Roles(roles), UseGuards(RolesGuard), ApiBearerAuth());
}

// usage
@Auth(Role.Admin)
@Get('admin/stats')
stats(@CurrentUser('id') userId: string): Promise<StatsResponse> { ... }
```

## See Also

- `core/auth.md`: `@Public()` and role guards.
- `stacks/transport/graphql.md`, `stacks/transport/websockets.md`: getting at the context in each transport.
