---
title: Jest
scope: stack
category: testing
detect: ["jest"]
---

# Jest

The Nest CLI's default test runner. Most Jest problems in Nest projects come from incomplete mock providers, e2e runs that never shut down, and slow `ts-jest` transforms on large codebases.

## Rules

- **MUST** `jest/nest-12-node` — On NestJS 12, Jest can load the ESM-only Nest packages only on Node 24.9+. Older Node fails with `ERR_REQUIRE_ASYNC_MODULE`. Use Jest 30 there; on older Node, Vitest is the supported path (see `stacks/version/nest-12.md`).
- **SHOULD** `jest/testing-module` — Unit-test providers with `Test.createTestingModule()`, supplying every dependency as a mock provider. Type the mocks as `jest.Mocked<T>`.
- **SHOULD** `jest/e2e-config` — Keep e2e tests in `test/*.e2e-spec.ts` with a separate config (`test/jest-e2e.json`, `testRegex: ".e2e-spec.ts$"`) so unit runs stay fast.
- **SHOULD** `jest/close-app` — Every e2e suite calls `await app.close()` in `afterAll`. If Jest hangs after the tests, run with `--detectOpenHandles` to find what's still open.
- **CONSIDER** `jest/auto-mocks` — When classes have many dependencies, use `createMock<T>()` from `@golevelup/ts-jest` instead of hand-written mock objects.
- **CONSIDER** `jest/swc` — When the suite is slow, swap `ts-jest` for `@swc/jest` (with decorator metadata enabled in `.swcrc`).

## When to Deviate

- The project already has its own mock helpers or factories → use them.
- Tests hit a real database via Testcontainers → no repository mocks; follow the project's setup.

## Unit Test Template

```typescript
// users/users.service.spec.ts
describe('UsersService', () => {
  let service: UsersService;
  let users: jest.Mocked<UsersRepository>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        UsersService,
        // Use the token the service injects. With TypeORM's @InjectRepository(User)
        // that's getRepositoryToken(User); with Prisma it's PrismaService.
        { provide: UsersRepository, useValue: { findById: jest.fn(), create: jest.fn() } },
      ],
    }).compile();

    service = module.get(UsersService);
    users = module.get(UsersRepository);
  });

  it('returns the user when found', async () => {
    const user = { id: '1', email: 'a@b.com' } as User;
    users.findById.mockResolvedValue(user);
    await expect(service.findOneOrFail('1')).resolves.toEqual(user);
  });

  it('throws NotFoundException when missing', async () => {
    users.findById.mockResolvedValue(null);
    await expect(service.findOneOrFail('1')).rejects.toThrow(NotFoundException);
  });
});
```

## E2E Test Template

```typescript
// test/users.e2e-spec.ts
describe('Users (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app); // the same global pipes/filters/prefix as main.ts
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /users/:id → 404 when not found', () =>
    request(app.getHttpServer())
      .get('/users/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`)
      .expect(404));
});
```

For Fastify, use `createNestApplication<NestFastifyApplication>(new FastifyAdapter())` and `await app.getHttpAdapter().getInstance().ready()` after `init()`.

## See Also

- `core/testing.md`: what to test and how to structure it
- `stacks/testing/vitest.md`: if the project uses Vitest instead
