---
title: Controllers
scope: core
category: core
detect: []
---

# Controllers

Controllers translate a transport request into a service call and the result into a response. Business logic or data access in a controller is hard to test, gets duplicated across transports, and leaks persistence fields to clients.

## Rules

- **MUST** `controllers/no-sensitive-fields` — Never return an object that contains secrets or internal fields (password hashes, tokens, internal flags, other tenants' IDs). Map to a response shape, or use a serializer that excludes them.
- **MUST** `controllers/static-before-param` — Declare static routes (`/users/me`) before parameterized ones (`/users/:id`) in the same controller. Otherwise the parameterized route captures them.
- **SHOULD** `controllers/thin` — No business logic and no data access. Parse input, call one service method, map the result. The same applies to GraphQL resolvers, WebSocket gateways and message handlers.
- **SHOULD** `controllers/map-responses` — Services return domain or persistence objects, and the controller (or a serializer) maps them to a response type. Annotate the handler's return type with the response type.
- **SHOULD** `controllers/avoid-res` — Don't inject `@Res()`. It bypasses interceptors and serialization and ties the handler to one platform. If you must set headers or cookies, use `@Res({ passthrough: true })`.
- **SHOULD** `controllers/specific-param-decorators` — Use `@Body()`, `@Query()`, `@Param()`, `@Headers()` or custom param decorators instead of `@Req()`.
- **SHOULD** `controllers/class-level-enhancers` — Apply guards, interceptors and pipes shared by every route at the class level.
- **CONSIDER** `controllers/versioning` — When the API has external consumers you can't redeploy in lockstep. If the project already versions routes (or deliberately doesn't), follow it.

## When to Deviate

- Streaming, SSE or file downloads that need low-level response control → `@Res({ passthrough: true })` or `StreamableFile`, not bare `@Res()`.
- The project uses a global serializer (`ClassSerializerInterceptor`, `ZodSerializerInterceptor`) that already strips sensitive fields → returning the object directly satisfies `controllers/map-responses`.

## Example

```typescript
// users/dto/user.response.ts
export class UserResponse {
  id!: string;
  email!: string;
  name!: string | null;

  static from(user: User): UserResponse {
    return { id: user.id, email: user.email, name: user.name }; // passwordHash never copied
  }
}

// users/users.controller.ts
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me') // static route first
  async me(@CurrentUser('id') id: string): Promise<UserResponse> {
    return UserResponse.from(await this.usersService.findOneOrFail(id));
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<UserResponse> {
    return UserResponse.from(await this.usersService.findOneOrFail(id));
  }
}
```

## See Also

- `stacks/transport/rest.md`: status codes, pagination, versioning setup and param pipes.
- `stacks/transport/graphql.md`, `stacks/transport/websockets.md`, `stacks/transport/microservices.md`.
- `core/validation.md`: input and output shapes.
