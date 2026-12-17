---
title: GraphQL
scope: stack
category: transport
detect: ["@nestjs/graphql"]
---

# GraphQL

GraphQL moves query shape to the client. Without batching, one list query fans out into hundreds of database calls. Without limits, a single nested query can exhaust the server. HTTP-oriented guards and decorators also silently stop working in resolvers.

## Rules

- **MUST** `graphql/dataloader` — Field resolvers (`@ResolveField`) that load related data for list results go through a DataLoader. Create a new loader per request (a request-scoped provider, a loader factory placed on the GraphQL context, or via `nestjs-cls`) so caches never leak between users.
- **MUST** `graphql/limits` — Public schemas enforce query depth and complexity limits, using a validation rule or plugin such as `graphql-depth-limit` or `graphql-query-complexity`.
- **MUST** `graphql/execution-context` — Guards, interceptors, filters and param decorators read the request through `GqlExecutionContext.create(context)`. `context.switchToHttp()` doesn't return the GraphQL request.
- **MUST** `graphql/no-leaked-errors` — Unexpected errors reach clients as a generic message. Strip stack traces and internal details in `formatError`, and log the original server-side.
- **SHOULD** `graphql/schema-style` — Follow the project's approach (code-first `@ObjectType` classes or schema-first `.graphql` files). Don't mix them.
- **SHOULD** `graphql/thin-resolvers` — Resolvers are like controllers: map args, call a service or handler, return. No business logic or data access.
- **SHOULD** `graphql/validate-args` — `@Args()` input types are validated by the project's global validation pipe, just like HTTP DTOs.
- **SHOULD** `graphql/subscriptions-protocol` — Write subscriptions with `graphql-ws`. `subscriptions-transport-ws` is unmaintained and removed in NestJS 12, and the two protocols are wire-incompatible, so don't switch an existing API's protocol without updating its clients.
- **CONSIDER** `graphql/prod-introspection` — When the schema isn't meant to be public, disable introspection and the playground or GraphiQL in production.

## When to Deviate

- Internal schema used only by your own trusted clients → limits can be looser, but keep `graphql/dataloader`.
- The ORM already batches the relation (a single `include` or join resolved in the parent query) → no loader is needed for that field.

## Example

```typescript
// Request-aware guard
@Injectable()
export class GqlAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { req } = GqlExecutionContext.create(context).getContext<{ req: Request }>();
    return Boolean(req.user);
  }
}

// Batched field resolver: one query per request, not one per post
@Resolver(() => Post)
export class PostsResolver {
  @ResolveField(() => User)
  author(@Parent() post: Post, @Context('loaders') loaders: Loaders): Promise<User> {
    return loaders.userById.load(post.authorId);
  }
}
```

```typescript
// app.module.ts: build fresh loaders per request in the context factory
GraphQLModule.forRootAsync<ApolloDriverConfig>({
  driver: ApolloDriver,
  imports: [UsersModule],
  inject: [UsersService, ConfigService],
  useFactory: (users: UsersService, config: ConfigService) => ({
    autoSchemaFile: true,
    introspection: config.get('NODE_ENV') !== 'production',
    context: ({ req }) => ({ req, loaders: createLoaders(users) }),
    formatError: (err) => sanitizeGraphQLError(err),
  }),
}),
```

On NestJS 12, `playground` is replaced by `graphiql`. Driver options (`graphiql`, `formatError`, plugins) also differ between Apollo and Mercurius and across major versions. Check the docs for your version.

## See Also

- `core/controllers.md`: the same thin-layer rules apply to resolvers
- `core/auth.md`, `core/error-handling.md`
- `core/data-access.md`: N+1 queries
