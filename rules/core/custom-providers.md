---
title: Custom Providers & Injection Scopes
scope: core
category: core
detect: []
---

# Custom Providers & Injection Scopes

Custom providers let you swap implementations, inject interfaces and build clients from config. Picking the wrong injection scope quietly makes whole dependency chains get rebuilt on every request.

## Rules

- **SHOULD** `custom-providers/no-env-branching` — Don't choose an implementation by branching on `process.env` inside the provider array. Use a `useFactory` that reads `ConfigService`, or use `overrideProvider()` in tests.
- **SHOULD** `custom-providers/token-for-interfaces` — TypeScript interfaces don't exist at runtime. Inject them with a `Symbol` token plus `@Inject(TOKEN)`, or declare the contract as an `abstract class` and use that class as the token (no `@Inject` needed).
- **SHOULD** `custom-providers/right-recipe` — `useClass` swaps an implementation, `useValue` supplies constants and mocks, `useFactory` builds a provider from injected dependencies (`inject: [...]`), and `useExisting` aliases one token to an existing singleton.
- **SHOULD** `custom-providers/avoid-circular` — Remove circular dependencies by extracting the shared logic into a third provider or module. If you truly can't, use `forwardRef()` on **both** sides.
- **CONSIDER** `custom-providers/request-scope` — Use `Scope.REQUEST` or `Scope.TRANSIENT` only when a provider really must hold per-request or per-consumer state. The scope bubbles up: everything that injects a request-scoped provider becomes request-scoped too and is rebuilt on every request. For per-request context (tenant, user, request ID), prefer `AsyncLocalStorage` or `nestjs-cls` with singleton providers.

## When to Deviate

- A library requires request scope (for example some GraphQL DataLoader setups) → keep the request-scoped part as small as possible so the scope doesn't spread.
- The project already uses request-scoped context consistently → follow it, but don't add new request-scoped dependents casually.

## Example

```typescript
// payments/payment-gateway.ts — abstract class doubles as the DI token
export abstract class PaymentGateway {
  abstract charge(amountCents: number, customerId: string): Promise<ChargeResult>;
}

// payments/payments.module.ts
@Module({
  providers: [
    {
      provide: PaymentGateway,
      useFactory: (config: ConfigService): PaymentGateway =>
        config.get('payments.provider') === 'stripe'
          ? new StripeGateway(config.getOrThrow('payments.stripeKey'))
          : new SandboxGateway(),
      inject: [ConfigService],
    },
  ],
  exports: [PaymentGateway],
})
export class PaymentsModule {}

// consumer — no @Inject() needed
constructor(private readonly payments: PaymentGateway) {}

// test
Test.createTestingModule({ imports: [PaymentsModule] })
  .overrideProvider(PaymentGateway)
  .useValue(fakeGateway); // a stub implementing PaymentGateway
```

## See Also

- `core/modules.md`: where shared providers are registered.
- `core/multi-tenancy.md`: per-request tenant context without request scope.
- `stacks/architecture/hexagonal.md`: ports as abstract-class tokens.
