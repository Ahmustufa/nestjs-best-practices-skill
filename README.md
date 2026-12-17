# nestjs-best-practices-skill — NestJS Best Practices for AI Coding Agents

[![npm version](https://img.shields.io/npm/v/nestjs-best-practices-skill.svg)](https://www.npmjs.com/package/nestjs-best-practices-skill)
[![npm downloads](https://img.shields.io/npm/dm/nestjs-best-practices-skill.svg)](https://www.npmjs.com/package/nestjs-best-practices-skill)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![NestJS](https://img.shields.io/badge/NestJS-v10%20%7C%20v11%20%7C%20v12-red)](https://nestjs.com)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-Skill-blue)](https://claude.ai/code)
[![Codex](https://img.shields.io/badge/Codex-Compatible-black)](https://github.com/openai/codex)
[![OpenCode](https://img.shields.io/badge/OpenCode-Compatible-orange)](https://opencode.ai)
[![Cursor](https://img.shields.io/badge/Cursor-Compatible-purple)](https://cursor.sh)

`nestjs-best-practices-skill` turns your AI coding agent into a senior NestJS architect, one that **adapts to your project instead of forcing one stack on it**. It works with Claude Code, OpenAI Codex, OpenCode, Pi, Gemini CLI, GitHub Copilot CLI, Cursor, Windsurf, and any agent that reads `SKILL.md` or `AGENTS.md`.

The agent detects your **NestJS version** (10, 11 or 12) and your **stack**: ORM, validation library, HTTP platform, transports, architecture and test runner. It then applies:

- **24 core rule files** that hold for every NestJS project: architecture, validation, data access, auth, security, errors, testing, observability and more
- **Stack files** loaded only for what you use: TypeORM / Prisma / Drizzle / Mongoose, class-validator / Zod / Standard Schema, Express / Fastify, REST / GraphQL / microservices / WebSockets, layered / CQRS / hexagonal, Jest / Vitest
- **Version files** for NestJS 10, 11 and 12, so generated code uses APIs that exist in *your* version

Each rule has a tier (**MUST** / **SHOULD** / **CONSIDER**) and an ID. Your team can disable rules, re-tier them, or add its own in a committed `.nestjs-skill/` folder.

## Quick Install

```bash
npx nestjs-best-practices-skill
```

Pick one or more agents (space to toggle, `a` for all), then a scope:

```
  Select your AI coding agents:

  ❯ ◉ ◆  Claude Code
    ◉ ✦  Shared .agents/skills (Codex, OpenCode, Pi, Gemini CLI, Copilot CLI)
    ○ ◎  OpenAI Codex
    ○ ▣  OpenCode
    ○ π  Pi
    ○ ✧  Gemini CLI
    ○ ⬢  GitHub Copilot CLI
    ○ ⬡  Cursor
    ○ ◈  Windsurf
    ○ …  Custom path

  ↑/↓ navigate  space toggle  a all  ⏎ confirm
```

Non-interactive (CI, dotfiles, scripts):

```bash
npx nestjs-best-practices-skill --agent=claude,agents --global
npx nestjs-best-practices-skill --agent=codex --local
npx nestjs-best-practices-skill --path=/path/to/skills
```

> **Using several agents?** Install to **Claude Code + Shared `.agents/skills`**. Codex, OpenCode, Pi, Gemini CLI and Copilot CLI all read `~/.agents/skills`, so one copy covers them.

## Supported Agents

| Agent | Global | Local (project) |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `.claude/skills/` |
| Shared (Codex, OpenCode, Pi, Gemini CLI, Copilot CLI) | `~/.agents/skills/` | `.agents/skills/` |
| OpenAI Codex | `~/.codex/skills/` | `.codex/skills/` |
| OpenCode | `~/.config/opencode/skills/` | `.opencode/skills/` |
| Pi | `~/.pi/agent/skills/` | `.pi/skills/` |
| Gemini CLI | `~/.gemini/skills/` | `.gemini/skills/` |
| GitHub Copilot CLI | `~/.copilot/skills/` | `.github/skills/` |
| Cursor | `~/.cursor/skills/` | `.cursor/skills/` |
| Windsurf | `~/.windsurf/skills/` | `.windsurf/skills/` |

**Agents without skill support** can use the compiled `AGENTS.md`, which has every rule in one file. Reference it from your project's own `AGENTS.md` or rules file.

## How It Adapts

1. **Reads `.nestjs-skill/config.yml`** if your project has one.
2. **Detects the stack** from `package.json` and loads only the matching stack files.
3. **Detects the NestJS major** and loads its version file. Version files decide which APIs get used: `StandardSchemaValidationPipe` and `HealthIndicatorService` on v12, `nestjs-zod` and the legacy Terminus API on v10, and so on.
4. **Reads nearby code** to learn your conventions: layout, response shape, error format, request context, test style.
5. **Applies rules by precedence:** project config → version file → MUST → your established conventions → SHOULD → CONSIDER.

It never adds a second ORM, validation library or test runner, and it never bumps your NestJS major unless you ask.

### Rule Tiers

| Tier | Meaning |
|---|---|
| **MUST** | Correctness, security or data loss: always applied and always flagged in review. |
| **SHOULD** | Strong default; your project's established conventions take precedence. |
| **CONSIDER** | Context-dependent; applied only when the rule's stated trigger is present. |

## Customizing for Your Project

```bash
npx nestjs-best-practices-skill init
```

This scaffolds `.nestjs-skill/` with your detected version and stack:

```yaml
# .nestjs-skill/config.yml
stack:
  nest: 12
  orm: prisma
  validation: standard-schema
  platform: fastify
  transports: [rest]
  architecture: layered
  testing: vitest

rules:
  disable:
    - code-style/barrel-files
  tiers:
    testing/coverage-threshold: MUST

include:
  - rules/*.md          # your team's own rules

conventions:
  - Money is stored as integer cents
  - All responses use the ApiResponse<T> wrapper from src/common/api-response.ts
```

Team rules in `.nestjs-skill/rules/*.md` use the same format as the built-in ones (see [`templates/rule.md`](templates/rule.md)). Commit the folder, and every teammate's agent follows the same rules, whichever agent they use.

## What's Covered

### Core (every project)

| Category | Priority | What It Enforces |
|---|---|---|
| Project Structure | HIGH | Feature modules; follows your existing layout |
| Modules | CRITICAL | One instance of shared infra providers, explicit exports, `@Global()` restraint |
| Middleware | HIGH | Always call `next()`; version-correct wildcard routes |
| Controllers | CRITICAL | Thin handlers, no sensitive fields in responses, static-before-param routes |
| Services | HIGH | Business logic placement, constructor DI, typed errors |
| Custom Providers | HIGH | `useClass`/`useFactory`/`useValue`, CLS over REQUEST scope |
| Custom Decorators | MEDIUM | Transport-aware param decorators, `Reflector.createDecorator` |
| Validation | CRITICAL | Validate every input, strip or reject unknown props, never serialize secrets |
| Data Access | CRITICAL | Migrations only, transactions, no N+1, bounded pagination |
| Auth | CRITICAL | Deny-by-default, argon2id/bcrypt, object-level authorization, JWKS verification |
| Configuration | HIGH | Validate env at startup, no scattered `process.env` |
| Security Hardening | CRITICAL | Helmet, CORS with credentials, rate-limited auth endpoints, cookie flags |
| Error Handling | HIGH | No internal leaks, platform-agnostic filters, consistent error shape |
| Interceptors | HIGH | Never change an existing response contract; context-type guards |
| Logging | HIGH | No PII, structured logs, correlation IDs |
| Lifecycle | HIGH | Shutdown hooks, version-safe hook ordering |
| Testing | HIGH | The project's runner only, e2e cleanup, tenant/authz tests |
| OpenAPI | MEDIUM | Documented public APIs, protected docs UI |
| Health Checks | HIGH | Liveness never checks dependencies; split readiness probe |
| Scheduling & Events | MEDIUM | Single-runner crons, durable events when it matters |
| File Upload | HIGH | Size and type validation, no client filenames |
| Performance | MEDIUM | Measure first, queues for CPU work, version-correct cache config |
| Multi-Tenancy | CRITICAL | Every query scoped, fail closed, tenant from a trusted source |
| Code Style | MEDIUM | No `any`, explicit return types, follows project conventions |

### Stacks (loaded only when detected)

| Category | Options |
|---|---|
| ORM | TypeORM, Prisma, Drizzle, Mongoose |
| Validation | class-validator, Zod (`nestjs-zod`), Standard Schema (NestJS 12 built-in: Zod, Valibot, ArkType) |
| Platform | Express, Fastify |
| Transport | REST, GraphQL, Microservices, WebSockets |
| Architecture | Layered, CQRS, Hexagonal |
| Request context | nestjs-cls |
| Auth | Passport JWT |
| Testing | Jest, Vitest |
| NestJS version | 10, 11, 12 |

## NestJS 12

The v12 file covers:
- ESM packages and Node 20.19+/22.12+
- built-in Standard Schema validation and serialization (`@Body({ schema })`, `StandardSchemaValidationPipe`, `StandardSchemaSerializerInterceptor`)
- `@nestjs/config` with Standard Schema (Joi 18 + `libraryOptions`)
- removal of the legacy Terminus API (`HealthIndicatorService`)
- lifecycle hook ordering, `@Optional()` inheritance, `graphql-ws`/GraphiQL, NATS v3
- error codes, route-conflict diagnostics, structured log params, `@nestjs/observe`
- the `nest upgrade` path

## Verification

After installing, restart your agent and ask:

> "What NestJS version and stack do you detect in this project, and which skill rule files would you load?"

## FAQ

**Does it work with Prisma, Drizzle or Mongoose instead of TypeORM?**
Yes. Each has its own stack file, and core rules are ORM-neutral. A Prisma project never gets TypeORM code.

**Does it work with Zod instead of class-validator?**
Yes: `nestjs-zod` on NestJS 10/11, and the built-in Standard Schema pipe on NestJS 12 (Zod, Valibot, ArkType).

**Which NestJS versions are supported?**
10, 11 and 12. The agent writes code for the installed version and only upgrades when asked, one major at a time.

**Will it rewrite my existing code to its own style?**
No. Established project conventions beat SHOULD and CONSIDER rules. Only MUST rules (security, correctness, data loss) are flagged regardless, and your project config can turn those off too.

**How do I turn off a rule I disagree with?**
Add its ID to `rules.disable` in `.nestjs-skill/config.yml`. Rule IDs appear next to every rule, for example `controllers/versioning`.

**Does it work with Codex, OpenCode, Pi or Gemini CLI?**
Yes. Install to the shared `.agents/skills` location, or pick the agent directly.

**Does it conflict with the skills `nest new` installs on NestJS 12?**
No. They can coexist. This skill focuses on production practices and adapting to your stack, and your agent will use whichever skill matches the task.

## Contributing

New stacks, rules and fixes are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the rule format, tiers and how to add a stack. `npm run build` validates every rule file and regenerates `AGENTS.md`.

## File Structure

```
SKILL.md              # Entry point: detection, precedence, task → file map
AGENTS.md             # Generated: all rules in one file
rules/core/           # 24 stack-neutral rule files
rules/stacks/         # orm, validation, platform, transport, context, architecture, auth, testing, version
templates/            # rule.md (rule format), config.yml (project config)
scripts/build.js      # Validates rules, compiles AGENTS.md
bin/install.js        # Installer and `init`
```

## License

MIT
