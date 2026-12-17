---
name: nestjs-best-practices
description: Use when writing, reviewing, upgrading, or refactoring NestJS code (v10, v11, v12) — modules, controllers, resolvers, gateways, services, providers, DTOs, validation, guards, interceptors, filters, data access (TypeORM, Prisma, Drizzle, Mongoose), auth, configuration, testing, or performance. Adapts to the project's NestJS version, stack, and conventions.
license: MIT
metadata:
  author: Ahmed Mustafa
  version: "3.0.0"
---

# NestJS Best Practices

Rules for production NestJS code that **adapt to the project you're in**. The core rules are stack-neutral and version-neutral. Stack files add ORM-, validation-, platform-, transport- and architecture-specific guidance, and version files add NestJS 10/11/12 specifics. Each loads only when the project actually uses it.

All paths below are relative to this skill's directory. Agents that can't load files on demand can read `AGENTS.md`, which compiles every rule into one file.

## Workflow

Do these steps in order before writing or reviewing code.

### 1. Read project config

If `.nestjs-skill/config.yml` exists at the project root, read it. It may:
- pin the stack (overriding detection)
- disable rules by ID or change their tier
- add team rule files (`.nestjs-skill/rules/*.md`, same format as this skill's rule files)

Project config always wins.

### 2. Detect the stack

Read `package.json` and match **dependencies** against this table. Load every stack file whose packages are present. Skip the rest.

| Category | Package present | Load |
|---|---|---|
| ORM | `typeorm`, `@nestjs/typeorm` | `rules/stacks/orm/typeorm.md` |
| ORM | `@prisma/client` | `rules/stacks/orm/prisma.md` |
| ORM | `drizzle-orm` | `rules/stacks/orm/drizzle.md` |
| ORM | `mongoose`, `@nestjs/mongoose` | `rules/stacks/orm/mongoose.md` |
| Validation | `class-validator` | `rules/stacks/validation/class-validator.md` |
| Validation | `nestjs-zod`, or `zod` on NestJS 10/11 | `rules/stacks/validation/zod.md` |
| Validation | `zod`, `valibot` or `arktype` on NestJS 12+ without `nestjs-zod` | `rules/stacks/validation/standard-schema.md` |
| Platform | `@nestjs/platform-express` (or no platform package) | `rules/stacks/platform/express.md` |
| Platform | `@nestjs/platform-fastify` | `rules/stacks/platform/fastify.md` |
| Transport | any `@Controller()` in `src/`, or the task adds HTTP endpoints | `rules/stacks/transport/rest.md` |
| Transport | `@nestjs/graphql` | `rules/stacks/transport/graphql.md` |
| Transport | `@nestjs/microservices` | `rules/stacks/transport/microservices.md` |
| Transport | `@nestjs/websockets` | `rules/stacks/transport/websockets.md` |
| Request context | `nestjs-cls` | `rules/stacks/context/nestjs-cls.md` |
| Architecture | `@nestjs/cqrs` | `rules/stacks/architecture/cqrs.md` |
| Architecture | `domain/` + `application/` + `infrastructure/` (or `ports/` + `adapters/`) folders | `rules/stacks/architecture/hexagonal.md` |
| Architecture | neither of the above | `rules/stacks/architecture/layered.md` |
| Auth | `@nestjs/passport` with `passport-jwt` | `rules/stacks/auth/passport-jwt.md` |
| Testing | `vitest` | `rules/stacks/testing/vitest.md` |
| Testing | `jest` | `rules/stacks/testing/jest.md` |

**Edge cases:**
- **Two libraries in one category** (for example `class-validator` and `zod`): open two or three existing files of that kind and follow whichever the code actually uses. If both are in active use, load both.
- **A package with no stack file** (MikroORM, Sequelize, Valibot, etc.): apply the core rules, use that library's own idioms, and say there's no stack file for it.
- **No `package.json`, or an empty project** (greenfield): ask which ORM to use if the user hasn't said. For everything else, default to `express` + `class-validator` + `layered` + `rest` + `jest`, and say these are defaults the user can change.

### 2b. Detect the NestJS version

Read the major version of `@nestjs/core` (from `package.json`, or the lockfile if it's a range like `*`) and load the matching version file:

| `@nestjs/core` | Load |
|---|---|
| `10.x` | `rules/stacks/version/nest-10.md` |
| `11.x` | `rules/stacks/version/nest-11.md` |
| `12.x` | `rules/stacks/version/nest-12.md` |

- **Version files override examples elsewhere.** If a core or stack example uses an API the installed version doesn't have, use the equivalent from the version file.
- **Never change the NestJS major as a side effect.** Upgrades happen only when asked, one major at a time. Follow the target version file's upgrade notes, including `nest upgrade` on v12.
- **Older than 10 or newer than 12:** load the nearest version file, apply only rules you can confirm exist in that version, and say the version isn't covered.
- **New dependencies** must use majors compatible with the installed Nest version, not `latest`.

### 3. Learn the local conventions

Before generating code, open the existing files closest to what you're about to write, such as a sibling module, controller or service. Note:
- folder layout and file naming
- how DTOs and responses are shaped (envelope or bare, mappers or serializers)
- error format and exception types
- how request context (tenant, user, request ID) is accessed
- how tests are written

New code must look like it belongs next to the existing code.

### 4. Load the relevant rules

Load `rules/core/` files for the task (see the map below), plus the stack files from step 2, plus any team rules from step 1. When a request combines concerns (for example "add a users module **with signup** and **health checks**"), take the union of the matching rows. Don't load files unrelated to the task.

| Task | Core files |
|---|---|
| Upgrade NestJS major | version files for current and target majors, then `lifecycle`, `config`, `health-checks`, `testing` |
| New feature module / CRUD | `structure`, `modules`, `controllers`, `services`, `validation`, `data-access`, `error-handling`, `testing`, plus `multi-tenancy` if the data is tenant-scoped |
| Signup, login, passwords, tokens, user accounts | `auth`, `security-hardening`, `validation`, `logging` |
| Endpoint or handler change | `controllers`, `validation`, `error-handling` |
| Data model, queries, migrations | `data-access`, `multi-tenancy` (if tenant-scoped) |
| Auth, guards, roles | `auth`, `custom-decorators`, `security-hardening` |
| App bootstrap / `main.ts` | `config`, `security-hardening`, `lifecycle`, `error-handling`, `logging`, `health-checks` |
| DI, dynamic modules, scopes | `modules`, `custom-providers` |
| Cross-cutting concerns | `middleware`, `interceptors`, `custom-decorators`, `logging` |
| Background work | `scheduling-events`, `performance` |
| Uploads / downloads | `file-upload` |
| API docs | `openapi` |
| Performance / caching | `performance` |
| Full code review | all core files |

All core files: `structure`, `modules`, `middleware`, `controllers`, `services`, `custom-providers`, `custom-decorators`, `validation`, `data-access`, `auth`, `config`, `security-hardening`, `error-handling`, `interceptors`, `logging`, `lifecycle`, `testing`, `openapi`, `health-checks`, `scheduling-events`, `file-upload`, `performance`, `multi-tenancy`, `code-style`.

### 5. Apply with precedence

1. **Project config** (`.nestjs-skill/config.yml`): disabled rules are off, re-tiered rules use their new tier.
2. **Version file**: which APIs exist decides how any other rule is implemented.
3. **MUST rules**: always apply, even if existing code differs.
4. **Established project conventions**: these beat SHOULD and CONSIDER rules. A convention is "established" when it's the only or dominant pattern in the existing code, even if only one module exists so far. Follow it, and mention the rule as an option.
5. **SHOULD rules**: apply to new code where the project has no convention.
6. **CONSIDER rules**: apply only when their stated trigger is present.

Never swap or add a library from a different stack file than the one the project uses (TypeORM in a Prisma project, class-validator in a Zod project, Jest in a Vitest project) unless the user asks for it. When a rule needs a package that isn't installed (`helmet`, `@nestjs/terminus`, etc.), propose adding it and say why. Don't add it silently.

## Output Shapes

**When generating code:** write the code following the loaded rules. Change existing code only when the new code can't be correct without a minimal fix there (for example, wiring a shared provider once instead of twice), and say so. Then, in a few lines, list the NestJS version and stack you detected and any MUST-level problems in nearby existing code that you saw but didn't change.

**When reviewing code:** report findings in this order, each with its rule ID:
1. **MUST** violations: always reported.
2. **SHOULD** deviations: only where the project has no contrary established convention.
3. **CONSIDER** suggestions: only when the rule's trigger is present. Keep them to a short list.

Don't report a SHOULD or CONSIDER rule that the project has deliberately chosen against.

## Rule Tiers

| Tier | Meaning |
|---|---|
| **MUST** | Correctness, security, or data loss. Non-negotiable unless the project config disables it. |
| **SHOULD** | Strong default. Project conventions take precedence. |
| **CONSIDER** | Context-dependent. Each one states its trigger. |

Rule IDs look like `controllers/thin` or `prisma/single-client`. Use them in review findings and in `.nestjs-skill/config.yml`.

## Request Pipeline (all stacks)

```
Middleware → Guards → Interceptors (before) → Pipes → Handler → Interceptors (after) → Exception Filters
```
