---
title: Passport + JWT
scope: stack
category: auth
detect: ["@nestjs/passport", "passport-jwt"]
---

# Passport + JWT

A global-by-default guard means a new route is protected even when its author forgets about auth. Loose verification settings (any algorithm, expiry ignored) turn a JWT into a forgeable or permanent credential.

## Rules

- **MUST** `passport-jwt/pin-algorithms` — Verify tokens with an explicit `algorithms` list (for example `['RS256']` or `['HS256']`). Never accept whatever the token header says.
- **MUST** `passport-jwt/expiry` — `ignoreExpiration: false`. The secret or JWKS URI comes from `ConfigService`, never a literal.
- **SHOULD** `passport-jwt/global-guard` — Register `JwtAuthGuard` as an `APP_GUARD` and opt routes out with `@Public()`. Multiple `APP_GUARD`s run in registration order, so register the auth guard before `RolesGuard`.
- **SHOULD** `passport-jwt/minimal-principal` — `validate()` returns a small principal (`{ id, tenantId, roles }`), not the full user record. Load more in the service when needed.
- **SHOULD** `passport-jwt/register-async` — Configure `JwtModule.registerAsync()` with `ConfigService`.
- **SHOULD** `passport-jwt/token-lifetimes` — Short-lived access tokens (minutes) plus rotating refresh tokens, stored hashed server-side and revoked when reused.
- **CONSIDER** `passport-jwt/no-passport` — For new projects with JWT as the only strategy, a custom guard using `JwtService.verifyAsync()` (from `@nestjs/jwt`) is lighter than Passport.

## When to Deviate

- Tokens are issued by an external identity provider (Auth0, Cognito, Keycloak) → verify against its JWKS (for example with `jwks-rsa`'s `passportJwtSecret`) and don't issue refresh tokens yourself.
- The project uses sessions or API keys instead → this file doesn't apply. Use `core/auth.md`.

## Example

```typescript
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('auth.jwtSecret'),
      algorithms: ['HS256'],
    });
  }

  validate(payload: JwtPayload): Principal {
    return { id: payload.sub, tenantId: payload.tid, roles: payload.roles };
  }
}

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) { super(); }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    return isPublic ? true : super.canActivate(context);
  }
}

// app.module.ts: order matters
providers: [
  { provide: APP_GUARD, useClass: JwtAuthGuard },
  { provide: APP_GUARD, useClass: RolesGuard },
]
```

## See Also

- `core/auth.md`: password hashing, deny-by-default, resource ownership
- `core/custom-decorators.md`: `@CurrentUser()`, composed `@Auth()`
- `core/config.md`
