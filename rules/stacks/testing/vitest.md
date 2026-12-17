---
title: Vitest
scope: stack
category: testing
detect: ["vitest"]
---

# Vitest

Vitest transforms TypeScript with esbuild, which **doesn't emit decorator metadata** (`emitDecoratorMetadata`). Without that metadata, Nest can't resolve constructor dependencies: they're injected as `undefined`, and tests fail in confusing ways. SWC fixes this.

## Rules

- **MUST** `vitest/swc-plugin` — Configure `unplugin-swc` in every Vitest config that loads Nest classes. Without it, DI silently breaks.
- **SHOULD** `vitest/required-deps` — `unplugin-swc` needs `@swc/core` installed, and `Test.createTestingModule` needs `@nestjs/testing` at the same major as `@nestjs/core`. Propose adding whichever is missing.
- **MUST** `vitest/no-jest-apis` — Use `vi.fn()`, `vi.spyOn()` and `vi.mocked()`. Never `jest.*`, and don't add `@types/jest` to a Vitest project.
- **SHOULD** `vitest/e2e-config` — Keep a separate `vitest.config.e2e.ts` (with `include: ['test/**/*.e2e-spec.ts']`) so unit runs stay fast and isolated.
- **SHOULD** `vitest/close-app` — E2E suites call `await app.close()` in `afterAll`.
- **CONSIDER** `vitest/mock-extended` — When classes have many dependencies, use `vitest-mock-extended`'s `mock<T>()` for typed deep mocks.

## When to Deviate

- The project already sets up SWC some other way (a shared Vite plugin preset) → keep it, just confirm decorator metadata is emitted.

## Config

```typescript
// vitest.config.ts
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true, // optional; match the project
    root: './',
    include: ['src/**/*.spec.ts'],
  },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
```

If decorators still aren't recognized, add a `.swcrc` with `jsc.parser.decorators: true` and `jsc.transform.decoratorMetadata: true`. Check the `unplugin-swc` docs for your version.

## Unit Test Template

```typescript
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('UsersService', () => {
  let service: UsersService;
  const users = { findById: vi.fn(), create: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [UsersService, { provide: UsersRepository, useValue: users }],
    }).compile();
    service = module.get(UsersService);
  });

  it('throws NotFoundException when missing', async () => {
    users.findById.mockResolvedValue(null);
    await expect(service.findOneOrFail('1')).rejects.toThrow(NotFoundException);
  });
});
```

## See Also

- `core/testing.md`: what to test and how to structure it
- `stacks/testing/jest.md`: e2e template (same shape, with `vi` APIs)
