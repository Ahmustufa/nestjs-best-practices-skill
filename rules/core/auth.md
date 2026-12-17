---
title: Authentication & Authorization
scope: core
category: core
detect: []
---

# Authentication & Authorization

Auth bugs are security vulnerabilities. The common failures are routes that are accidentally public, weak password hashing, and checking *who* the caller is without checking *what* they may access.

## Rules

- **MUST** `auth/hash-passwords` — Store only password hashes, made with argon2id or bcrypt at cost ≥ 12. bcrypt silently ignores input beyond 72 bytes, so cap password length or pre-hash.
- **MUST** `auth/no-hardcoded-secrets` — Signing keys, client secrets and API keys come from config, never from source code.
- **MUST** `auth/object-level-authz` — For every resource access, check that the caller may act on *that specific* record (owner, tenant, ACL), not just that they're logged in or hold a role. Missing this check is IDOR.
- **MUST** `auth/verify-external-tokens` — Tokens from an external IdP (Auth0, Cognito, Keycloak, Entra) are verified against the issuer's JWKS, with `iss`, `aud`, `exp` and the allowed algorithms checked. Never decode without verifying.
- **SHOULD** `auth/deny-by-default` — Register the authentication guard globally (`APP_GUARD`) and opt public routes out explicitly with a `@Public()` decorator.
- **SHOULD** `auth/roles-guard` — Keep role and permission checks in a separate guard that reads handler metadata through `Reflector` (`getAllAndOverride` across handler and class).
- **SHOULD** `auth/generic-auth-errors` — Login and reset flows return the same error for "unknown user" and "wrong password", and take similar time either way.
- **CONSIDER** `auth/abac` — When permissions depend on attributes of the resource or user (owner, department, status), use a policy layer such as CASL instead of growing role checks.

## When to Deviate

- Auth is fully handled upstream (an API gateway or service mesh injects verified identity headers) → trust only those headers, only from the gateway's network, and still enforce `auth/object-level-authz` in the service.
- Session/cookie-based auth → see `core/security-hardening.md` for CSRF and cookie flags.

## Example

```typescript
// common/decorators/public.decorator.ts
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// app.module.ts — deny by default
providers: [
  { provide: APP_GUARD, useClass: AuthGuard },   // project's authentication guard
  { provide: APP_GUARD, useClass: RolesGuard },
],

// orders/orders.service.ts — object-level check
async findOneForUser(orderId: string, user: AuthUser): Promise<Order> {
  const order = await this.orders.findById(orderId);
  if (!order || (order.customerId !== user.id && !user.roles.includes(Role.Support))) {
    throw new NotFoundException(`Order ${orderId} not found`); // don't reveal existence
  }
  return order;
}
```

## See Also

- `stacks/auth/passport-jwt.md`: Passport JWT strategy, guard and token lifetimes.
- `core/custom-decorators.md`: `@CurrentUser()`, `@Roles()`, `@Auth()`.
- `core/security-hardening.md`: rate limiting auth endpoints, and cookies.
