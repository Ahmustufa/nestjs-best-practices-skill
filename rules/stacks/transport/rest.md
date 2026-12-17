---
title: REST / HTTP Controllers
scope: stack
category: transport
detect: []
---

# REST / HTTP Controllers

**Detected when:** the project has any `@Controller()` class in `src/`. Route-order bugs silently send requests to the wrong handler. Unbounded list endpoints take databases down. Changing a response shape breaks every client already using it.

## Rules

- **MUST** `rest/keep-contracts` — Don't change an existing endpoint's response shape, status codes or field names. Add a new field, a new endpoint, or a new version instead.
- **SHOULD** `rest/status-codes` — `201` on create, `204` on delete with no body, `200` otherwise. Set them with `@HttpCode()` when Nest's default (`201` for every `@Post`) is wrong, for example on a `POST /auth/login` that creates nothing.
- **SHOULD** `rest/parse-pipes` — Validate path and query params with built-in pipes that match the project's ID type: `ParseUUIDPipe` for UUIDs, `ParseIntPipe` for integer IDs.
- **SHOULD** `rest/paginate-lists` — List endpoints are paginated and enforce a server-side maximum page size. Never return an unbounded collection.
- **CONSIDER** `rest/cursor-pagination` — Use cursor (keyset) pagination when the data set is large or rows are inserted while clients page through it.
- **CONSIDER** `rest/versioning` — When the API has external consumers you can't redeploy together with the server, enable versioning (`app.enableVersioning({ type: VersioningType.URI })`, or by header) and version breaking changes.
- **CONSIDER** `rest/idempotency-keys` — For non-idempotent `POST`s that clients retry (payments, orders), accept an `Idempotency-Key` header and return the stored result on a replay.
- **CONSIDER** `rest/global-prefix` — For new APIs, use `app.setGlobalPrefix('api', { exclude: ['health'] })` so probes stay at a stable path.

## When to Deviate

- The project already uses a different pagination shape or param style → follow it. `rest/keep-contracts` outranks consistency with this file.
- Internal API whose only client is deployed with it (a backend-for-frontend) → skip versioning.
- IDs are slugs or ULIDs → validate with the project's own pipe or DTO, not `ParseUUIDPipe`.

## Example

```typescript
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me') // static route first
  me(@CurrentUser() user: Principal): Promise<UserResponseDto> {
    return this.users.findById(user.id);
  }

  @Get()
  list(@Query() query: ListUsersQueryDto): Promise<Page<UserResponseDto>> {
    return this.users.list(query); // query.limit capped in the DTO, e.g. @Max(100)
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return this.users.findById(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.users.remove(id);
  }
}
```

```typescript
// main.ts — only when rest/versioning applies
app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
```

## See Also

- `core/controllers.md`: thin controllers, response DTOs
- `core/validation.md`: query DTOs and limits
- `core/health-checks.md`: probe paths
