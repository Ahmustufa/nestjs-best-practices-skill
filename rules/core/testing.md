---
title: Testing
scope: core
category: core
detect: []
---

# Testing

Tests catch regressions only when they exercise the same wiring as production and assert on behaviour. Tests that mirror the implementation break on every refactor and miss real bugs.

## Rules

- **MUST** `testing/project-runner` — Use the project's existing test runner and mocking utilities. Never introduce a second runner (for example Jest into a Vitest project).
- **MUST** `testing/close-app` — E2E tests call `await app.close()` in `afterAll()`, or open handles hang the run.
- **MUST** `testing/security-boundaries` — Where tenant isolation or authorization exists, test it: a user must not read another tenant's or another user's data.
- **SHOULD** `testing/testing-module` — Unit-test providers with `Test.createTestingModule()`, and replace dependencies with `useValue` mocks or `overrideProvider()`.
- **SHOULD** `testing/behaviour` — Assert on outputs, thrown exceptions and observable side effects, not on private calls or call order.
- **SHOULD** `testing/shared-app-config` — Export a `configureApp(app)` from `main.ts` and call it in e2e setup, so pipes, filters, prefixes and versioning match production.
- **SHOULD** `testing/co-located-specs` — Put `*.spec.ts` next to the file it tests. Follow the project if it uses a separate `test/` tree.
- **SHOULD** `testing/request-scoped` — Resolve request-scoped or transient providers with `moduleRef.resolve()`, not `.get()`.
- **CONSIDER** `testing/coverage-threshold` — A coverage threshold. Trigger: the team has agreed on one. It's a policy, not a framework rule.

## When to Deviate

- Pure functions and domain classes with no DI don't need a testing module. Instantiate them directly.
- Data-access code is often better tested against a real database (container or test schema) than against mocks of the ORM.

## Example

```typescript
// users/users.service.spec.ts — runner-specific mock helpers (jest.fn / vi.fn) per stack file
describe('UsersService', () => {
  let service: UsersService;
  const users = { findById: mockFn(), create: mockFn() };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [UsersService, { provide: UsersRepository, useValue: users }],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('throws NotFoundException when the user does not exist', async () => {
    users.findById.mockResolvedValue(null);
    await expect(service.findOneOrFail('missing')).rejects.toThrow(NotFoundException);
  });
});

// test/users.e2e-spec.ts
beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  configureApp(app); // same pipes/filters/prefix as main.ts
  await app.init();
});
afterAll(() => app.close());
```

## See Also

- `stacks/testing/jest.md`, `stacks/testing/vitest.md`: runner setup and mock APIs.
- The ORM stack files: test database and repository mocking.
