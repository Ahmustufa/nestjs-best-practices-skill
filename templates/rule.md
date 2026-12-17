---
title: Example Topic
scope: core            # core = applies to every NestJS project; stack = only when `detect` matches
category: example      # stack files: orm | validation | platform | transport | architecture | auth | testing
detect: []             # stack files only: package names (from package.json) that activate this file
---

# Example Topic

One or two sentences on what goes wrong without these rules. Keep it concrete.

## Rules

- **MUST** `example/rule-id` — A correctness, security, or data-loss rule. Applies even when existing code does otherwise.
- **SHOULD** `example/another-rule` — A strong default. Follow the project's established convention instead when one exists.
- **CONSIDER** `example/optional-rule` — Only when <observable trigger>, e.g. "the API has external consumers".

## When to Deviate

- <Observable condition> → <what to do instead>.

## Example

```typescript
// One complete, realistic example. Prefer stack-neutral code in core files;
// stack-specific code belongs in rules/stacks/<category>/<option>.md.
```

## See Also

- `stacks/<category>/<option>.md` — stack-specific details for this topic.
