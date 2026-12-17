#!/usr/bin/env node
// Validates every rule file and compiles AGENTS.md from rules/core and rules/stacks.
// Usage: node scripts/build.js [--check]   (--check validates without writing AGENTS.md)

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RULES_DIR = path.join(ROOT, 'rules');
const SKILL_MD = path.join(ROOT, 'SKILL.md');
const AGENTS_MD = path.join(ROOT, 'AGENTS.md');
const PKG = require(path.join(ROOT, 'package.json'));

const TIERS = ['MUST', 'SHOULD', 'CONSIDER'];
const RULE_LINE = /^- \*\*(MUST|SHOULD|CONSIDER)\*\* `([a-z0-9-]+\/[a-z0-9-]+)` — \S/;
const CHECK_ONLY = process.argv.includes('--check');

const errors = [];
const fail = (file, msg) => errors.push(`${path.relative(ROOT, file)}: ${msg}`);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return e.name.endsWith('.md') && !e.name.startsWith('_') ? [p] : [];
  });
}

function parseFrontmatter(file, text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) {
    fail(file, 'missing frontmatter');
    return { meta: {}, body: text };
  }
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*?)\s*(#.*)?$/);
    if (!kv) continue;
    let value = kv[2];
    if (value.startsWith('[')) {
      value = value.slice(1, -1).split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    }
    meta[kv[1]] = value;
  }
  return { meta, body: text.slice(m[0].length).trim() };
}

function loadRule(file) {
  const rel = path.relative(RULES_DIR, file).replace(/\\/g, '/');
  const { meta, body } = parseFrontmatter(file, fs.readFileSync(file, 'utf8'));
  const id = path.basename(file, '.md');
  const expectedScope = rel.startsWith('core/') ? 'core' : 'stack';

  for (const key of ['title', 'scope', 'category']) {
    if (!meta[key]) fail(file, `frontmatter is missing "${key}"`);
  }
  if (meta.scope && meta.scope !== expectedScope) {
    fail(file, `scope "${meta.scope}" does not match location (expected "${expectedScope}")`);
  }
  if (expectedScope === 'stack' && !Array.isArray(meta.detect)) {
    fail(file, 'stack files need a "detect" list (use [] for structure-detected stacks)');
  }

  const ruleIds = [];
  for (const line of body.split('\n')) {
    if (!/^- \*\*(MUST|SHOULD|CONSIDER)\*\*/.test(line)) continue;
    const m = line.match(RULE_LINE);
    if (!m) {
      fail(file, `malformed rule line: ${line.slice(0, 80)}`);
      continue;
    }
    if (!m[2].startsWith(`${id}/`)) fail(file, `rule ID "${m[2]}" must be prefixed with "${id}/"`);
    ruleIds.push({ id: m[2], tier: m[1] });
  }
  if (ruleIds.length === 0) fail(file, 'no rules found');
  if (!/^## When to Deviate/m.test(body)) fail(file, 'missing "## When to Deviate" section');

  return { file, rel, meta, body, ruleIds };
}

const files = walk(RULES_DIR).sort();
const rules = files.map(loadRule);

// Rule IDs are public API (projects reference them in .nestjs-skill/config.yml), so they must be unique.
const seen = new Map();
for (const r of rules) {
  for (const { id } of r.ruleIds) {
    if (seen.has(id)) fail(r.file, `duplicate rule ID "${id}" (also in ${seen.get(id)})`);
    else seen.set(id, r.rel);
  }
}

// Every stack file must be reachable from SKILL.md's detection table; every referenced file must exist.
const skill = fs.readFileSync(SKILL_MD, 'utf8');
for (const r of rules.filter((r) => r.rel.startsWith('stacks/'))) {
  if (!skill.includes(`rules/${r.rel}`)) fail(SKILL_MD, `stack file rules/${r.rel} is not in the detection table`);
}
for (const [, ref] of skill.matchAll(/`(rules\/[\w/.-]+\.md)`/g)) {
  if (!fs.existsSync(path.join(ROOT, ref))) fail(SKILL_MD, `references missing file ${ref}`);
}
const coreNames = rules.filter((r) => r.rel.startsWith('core/')).map((r) => path.basename(r.rel, '.md'));
for (const name of coreNames) {
  if (!skill.includes(`\`${name}\``)) fail(SKILL_MD, `core file "${name}" is not listed`);
}
const versionMatch = skill.match(/version:\s*"([^"]+)"/);
if (!versionMatch || versionMatch[1] !== PKG.version) {
  fail(SKILL_MD, `metadata version must match package.json (${PKG.version})`);
}

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}

const count = (tier) => rules.reduce((n, r) => n + r.ruleIds.filter((x) => x.tier === tier).length, 0);
const summary = `${rules.length} files, ${seen.size} rules (${TIERS.map((t) => `${count(t)} ${t}`).join(', ')})`;

if (CHECK_ONLY) {
  console.log(`✓ ${summary}`);
  process.exit(0);
}

// Push headings down so each rule file nests under its section; leave `#` lines inside code fences alone.
const demote = (body, levels) => {
  let inFence = false;
  return body
    .split('\n')
    .map((line) => {
      if (/^\s*```/.test(line)) inFence = !inFence;
      return inFence ? line : line.replace(/^(#{1,4}) /, (_, h) => `${'#'.repeat(levels)}${h} `);
    })
    .join('\n');
};
const section = (r, levels = 1) => {
  const detect = r.meta.detect && r.meta.detect.length ? `\n\n_Applies when: ${r.meta.detect.map((d) => `\`${d}\``).join(', ')}_` : '';
  return `<!-- source: rules/${r.rel} -->\n${demote(r.body, levels)}${detect}`;
};

const core = rules.filter((r) => r.rel.startsWith('core/'));
const stacks = rules.filter((r) => r.rel.startsWith('stacks/'));
const categories = [...new Set(stacks.map((r) => r.rel.split('/')[1]))];

const out = [
  '<!-- GENERATED by scripts/build.js from rules/ — do not edit by hand. Run `npm run build`. -->',
  '',
  '# NestJS Best Practices — Compiled Rules',
  '',
  `Version ${PKG.version} · ${summary}.`,
  '',
  'This is the full compiled rule set for tools that read a single file. Agents that support skills should start from `SKILL.md`, which detects the project stack and loads only the relevant files.',
  '',
  '## How to Apply',
  '',
  '1. **Detect the stack** from `package.json` and apply only the stack sections that match. Never introduce a library from a stack section the project does not use.',
  '2. **Read `.nestjs-skill/config.yml`** if present. Disabled rules are off, re-tiered rules use their new tier, and team rules apply too.',
  '3. **Precedence:** project config → MUST rules → established project conventions → SHOULD rules → CONSIDER rules (only when their trigger is present).',
  '',
  '| Tier | Meaning |',
  '|---|---|',
  '| **MUST** | Correctness, security, or data loss. Always applies unless the project config disables it. |',
  '| **SHOULD** | Strong default; the project\'s established conventions take precedence. |',
  '| **CONSIDER** | Context-dependent; apply only when the stated trigger is present. |',
  '',
  '---',
  '',
  '# Core Rules (all projects)',
  '',
  ...core.map(section).flatMap((s) => [s, '', '---', '']),
  '# Stack Rules (apply only the stacks your project uses)',
  '',
  ...categories.flatMap((cat) => [
    `## Stack: ${cat}`,
    '',
    ...stacks.filter((r) => r.rel.split('/')[1] === cat).map((r) => section(r, 2)).flatMap((s) => [s, '', '---', '']),
  ]),
].join('\n');

fs.writeFileSync(AGENTS_MD, out.trimEnd() + '\n');
console.log(`✓ AGENTS.md written — ${summary}`);
