#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const os = require('os');

// ── Colors (ANSI) ──────────────────────────────────────────────
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  white: '\x1b[37m',
  bgCyan: '\x1b[46m',
  bgGreen: '\x1b[42m',
  black: '\x1b[30m',
};

// ── Config ─────────────────────────────────────────────────────
const SKILL_NAME = 'nestjs-best-practices';
const PACKAGE_DIR = path.resolve(__dirname, '..');
const FILES_TO_COPY = ['SKILL.md', 'AGENTS.md'];
const DIRS_TO_COPY = ['rules', 'templates'];
const PROJECT_CONFIG_DIR = '.nestjs-skill';

// Skills directories per agent: `global` is relative to ~, `local` to the project root.
// `.agents/skills` is the cross-agent location read by Codex, OpenCode, Pi, Gemini CLI and Copilot CLI.
const AGENTS = [
  { id: 'claude', name: 'Claude Code', icon: '◆', global: '.claude/skills', local: '.claude/skills' },
  { id: 'agents', name: 'Shared .agents/skills', hint: 'Codex, OpenCode, Pi, Gemini CLI, Copilot CLI', icon: '✦', global: '.agents/skills', local: '.agents/skills' },
  { id: 'codex', name: 'OpenAI Codex', icon: '◎', global: '.codex/skills', local: '.codex/skills' },
  { id: 'opencode', name: 'OpenCode', icon: '▣', global: '.config/opencode/skills', local: '.opencode/skills' },
  { id: 'pi', name: 'Pi', icon: 'π', global: '.pi/agent/skills', local: '.pi/skills' },
  { id: 'gemini', name: 'Gemini CLI', icon: '✧', global: '.gemini/skills', local: '.gemini/skills' },
  { id: 'copilot', name: 'GitHub Copilot CLI', icon: '⬢', global: '.copilot/skills', local: '.github/skills' },
  { id: 'cursor', name: 'Cursor', icon: '⬡', global: '.cursor/skills', local: '.cursor/skills' },
  { id: 'windsurf', name: 'Windsurf', icon: '◈', global: '.windsurf/skills', local: '.windsurf/skills' },
];
const CUSTOM = { id: 'custom', name: 'Custom path', icon: '…' };
const skillPath = (base, rel) => path.join(base, rel, SKILL_NAME);

function parseArgs(argv) {
  const args = { command: 'install', agents: null, scope: null, path: null };
  for (const arg of argv) {
    if (arg === 'init' || arg === 'install') args.command = arg;
    else if (arg === '--global' || arg === '-g') args.scope = 'global';
    else if (arg === '--local' || arg === '-l') args.scope = 'local';
    else if (arg.startsWith('--agent=')) args.agents = arg.slice(8).split(',').map((a) => a.trim()).filter(Boolean);
    else if (arg.startsWith('--path=')) args.path = arg.slice(7);
    else if (arg === '--help' || arg === '-h') args.command = 'help';
    else args.command = 'unknown';
  }
  return args;
}

function usage() {
  console.log(`
  Usage:
    npx ${SKILL_NAME}-skill                     Interactive install
    npx ${SKILL_NAME}-skill --agent=<ids> [--global|--local]
    npx ${SKILL_NAME}-skill --path=<skills-dir>
    npx ${SKILL_NAME}-skill init                Scaffold .nestjs-skill/ in this project

  Agent ids: ${AGENTS.map((a) => a.id).join(', ')}, all
  Example:   npx ${SKILL_NAME}-skill --agent=claude,agents --global
`);
}

const SCOPE_OPTIONS = [
  { name: 'Global (available in all projects)', icon: '🌐' },
  { name: 'Local (current project only)', icon: '📁' },
];

// ── Helpers ────────────────────────────────────────────────────
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    entry.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}

function installTo(destDir) {
  if (fs.existsSync(destDir)) fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });
  for (const file of FILES_TO_COPY) {
    const src = path.join(PACKAGE_DIR, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(destDir, file));
  }
  for (const dir of DIRS_TO_COPY) {
    const src = path.join(PACKAGE_DIR, dir);
    if (fs.existsSync(src)) copyDir(src, path.join(destDir, dir));
  }
}

// ── Stack detection (mirrors the table in SKILL.md) ───────────
function detectStack(projectDir) {
  const pkgPath = path.join(projectDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const has = (...names) => names.some((n) => n in deps);
  const exists = (...parts) => fs.existsSync(path.join(projectDir, ...parts));
  const first = (pairs) => (pairs.find(([present]) => present) || [false, ''])[1];

  const transports = [
    has('@nestjs/platform-express', '@nestjs/platform-fastify') || !has('@nestjs/graphql', '@nestjs/microservices') ? 'rest' : null,
    has('@nestjs/graphql') ? 'graphql' : null,
    has('@nestjs/microservices') ? 'microservices' : null,
    has('@nestjs/websockets') ? 'websockets' : null,
  ].filter(Boolean);

  const hexagonal = (exists('src', 'domain') && exists('src', 'infrastructure')) || exists('src', 'ports');

  const nestMajor = (deps['@nestjs/core'] || '').match(/(\d+)/);
  const nest = nestMajor ? nestMajor[1] : '';
  const schemaLib = has('zod', 'valibot', 'arktype');

  return {
    nest,
    orm: first([
      [has('typeorm', '@nestjs/typeorm'), 'typeorm'],
      [has('@prisma/client'), 'prisma'],
      [has('drizzle-orm'), 'drizzle'],
      [has('mongoose', '@nestjs/mongoose'), 'mongoose'],
    ]),
    validation: first([
      [has('nestjs-zod') && !has('class-validator'), 'zod'],
      [schemaLib && !has('class-validator') && Number(nest) >= 12, 'standard-schema'],
      [schemaLib && !has('class-validator'), 'zod'],
      [has('class-validator') && !has('zod', 'nestjs-zod'), 'class-validator'],
    ]),
    platform: has('@nestjs/platform-fastify') ? 'fastify' : 'express',
    transports: `[${transports.join(', ')}]`,
    architecture: has('@nestjs/cqrs') ? 'cqrs' : hexagonal ? 'hexagonal' : 'layered',
    auth: has('passport-jwt') ? 'passport-jwt' : '',
    testing: first([[has('vitest'), 'vitest'], [has('jest'), 'jest']]),
  };
}

// ── `init`: scaffold .nestjs-skill/ in the current project ────
function init() {
  const projectDir = process.cwd();
  const configDir = path.join(projectDir, PROJECT_CONFIG_DIR);
  const configFile = path.join(configDir, 'config.yml');

  console.log();
  if (fs.existsSync(configFile)) {
    console.log(`  ${c.yellow}!${c.reset} ${path.relative(projectDir, configFile)} already exists — leaving it untouched.\n`);
    return;
  }

  const stack = detectStack(projectDir);
  if (!stack) {
    console.log(`  ${c.yellow}!${c.reset} No package.json found — stack keys left empty for you to fill in.`);
  }
  const template = fs.readFileSync(path.join(PACKAGE_DIR, 'templates', 'config.yml'), 'utf8');
  const config = template.replace(/__([A-Z]+)__/g, (_, key) => (stack ? stack[key.toLowerCase()] : '') || '');

  fs.mkdirSync(path.join(configDir, 'rules'), { recursive: true });
  fs.writeFileSync(configFile, config);
  fs.writeFileSync(path.join(configDir, 'rules', '.gitkeep'), '');

  console.log(`  ${c.green}✓${c.reset} Created ${c.bold}${PROJECT_CONFIG_DIR}/config.yml${c.reset}`);
  if (stack) {
    for (const [key, value] of Object.entries(stack)) {
      console.log(`    ${c.dim}${key.padEnd(13)}${c.reset}${value || `${c.yellow}(not detected — auto-detect at runtime)${c.reset}`}`);
    }
  }
  console.log(`  ${c.green}✓${c.reset} Created ${c.bold}${PROJECT_CONFIG_DIR}/rules/${c.reset} ${c.dim}for team rule files${c.reset}`);
  console.log();
  console.log(`  ${c.dim}Edit the config to pin your stack, disable rules, or add conventions. Commit it.${c.reset}\n`);
}

function countMd(rel) {
  const dir = path.join(PACKAGE_DIR, rel);
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) => n + (e.isDirectory() ? countMd(path.join(rel, e.name)) : e.name.endsWith('.md') ? 1 : 0),
    0,
  );
}

function hideCursor() { process.stdout.write('\x1b[?25l'); }
function showCursor() { process.stdout.write('\x1b[?25h'); }
function clearLines(n) {
  for (let i = 0; i < n; i++) {
    process.stdout.write('\x1b[1A\x1b[2K');
  }
}

// ── Shared readline for non-TTY ────────────────────────────────
let _rl = null;
function getRL() {
  if (!_rl) _rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return _rl;
}
function closeRL() { if (_rl) { _rl.close(); _rl = null; } }

// ── Fallback Select (non-TTY) ──────────────────────────────────
function selectFallback(title, options) {
  return new Promise((resolve) => {
    const rl = getRL();
    console.log(`\n  ${c.bold}${c.cyan}${title}${c.reset}\n`);
    options.forEach((opt, i) => {
      console.log(`    ${c.cyan}${i + 1})${c.reset} ${opt.icon}  ${opt.name}`);
    });
    console.log();
    rl.question(`  ${c.bold}Enter number:${c.reset} `, (answer) => {
      const idx = parseInt(answer.trim(), 10) - 1;
      if (isNaN(idx) || idx < 0 || idx >= options.length) {
        console.log(`\n  ${c.red}✗${c.reset} Invalid choice. Exiting.\n`);
        closeRL();
        process.exit(1);
      }
      console.log();
      resolve(idx);
    });
  });
}

// ── Interactive Select ─────────────────────────────────────────
function select(title, options) {
  // Fallback for non-TTY (piped input, CI, etc.)
  if (!process.stdin.isTTY) {
    return selectFallback(title, options);
  }

  return new Promise((resolve) => {
    let selected = 0;
    const { stdin, stdout } = process;

    function render() {
      const lines = [];
      lines.push(`  ${c.bold}${c.cyan}${title}${c.reset}\n`);
      options.forEach((opt, i) => {
        if (i === selected) {
          lines.push(`  ${c.bgCyan}${c.black}${c.bold} ${opt.icon}  ${opt.name} ${c.reset}`);
        } else {
          lines.push(`  ${c.dim}   ${opt.icon}  ${opt.name}${c.reset}`);
        }
      });
      lines.push(`\n  ${c.dim}↑/↓ navigate  ⏎ select${c.reset}`);
      return lines;
    }

    hideCursor();
    let rendered = render();
    stdout.write(rendered.join('\n') + '\n');

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    function onKey(key) {
      // Ctrl+C
      if (key === '\u0003') {
        showCursor();
        stdin.setRawMode(false);
        stdin.removeListener('data', onKey);
        process.exit(0);
      }
      // Up arrow
      if (key === '\x1b[A' || key === 'k') {
        selected = (selected - 1 + options.length) % options.length;
      }
      // Down arrow
      if (key === '\x1b[B' || key === 'j') {
        selected = (selected + 1) % options.length;
      }
      // Enter
      if (key === '\r' || key === '\n') {
        showCursor();
        stdin.setRawMode(false);
        stdin.removeListener('data', onKey);
        stdin.pause();
        clearLines(rendered.length);
        stdout.write(`  ${c.bold}${c.cyan}${title}${c.reset} ${c.green}${options[selected].icon}  ${options[selected].name}${c.reset}\n\n`);
        resolve(selected);
        return;
      }

      clearLines(rendered.length);
      rendered = render();
      stdout.write(rendered.join('\n') + '\n');
    }

    stdin.on('data', onKey);
  });
}

// ── Multi Select (space toggles, enter confirms) ──────────────
function multiSelect(title, options) {
  if (!process.stdin.isTTY) {
    return new Promise((resolve) => {
      const rl = getRL();
      console.log(`\n  ${c.bold}${c.cyan}${title}${c.reset}\n`);
      options.forEach((opt, i) => console.log(`    ${c.cyan}${i + 1})${c.reset} ${opt.icon}  ${opt.name}`));
      console.log();
      rl.question(`  ${c.bold}Enter numbers (comma-separated):${c.reset} `, (answer) => {
        const picked = answer.split(',').map((n) => parseInt(n.trim(), 10) - 1).filter((i) => i >= 0 && i < options.length);
        if (picked.length === 0) {
          console.log(`\n  ${c.red}✗${c.reset} Invalid choice. Exiting.\n`);
          closeRL();
          process.exit(1);
        }
        resolve([...new Set(picked)]);
      });
    });
  }

  return new Promise((resolve) => {
    let cursor = 0;
    const chosen = new Set();
    const { stdin, stdout } = process;

    function render() {
      const lines = [`  ${c.bold}${c.cyan}${title}${c.reset}\n`];
      options.forEach((opt, i) => {
        const box = chosen.has(i) ? `${c.green}◉${c.reset}` : '○';
        const hint = opt.hint ? ` ${c.dim}(${opt.hint})${c.reset}` : '';
        const label = `${box} ${opt.icon}  ${opt.name}`;
        lines.push(i === cursor ? `  ${c.cyan}❯${c.reset} ${c.bold}${label}${c.reset}${hint}` : `    ${label}${hint}`);
      });
      lines.push(`\n  ${c.dim}↑/↓ navigate  space toggle  a all  ⏎ confirm${c.reset}`);
      return lines;
    }

    hideCursor();
    let rendered = render();
    stdout.write(rendered.join('\n') + '\n');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    function onKey(key) {
      if (key === '\u0003') {
        showCursor();
        stdin.setRawMode(false);
        process.exit(0);
      }
      if (key === '\x1b[A' || key === 'k') cursor = (cursor - 1 + options.length) % options.length;
      if (key === '\x1b[B' || key === 'j') cursor = (cursor + 1) % options.length;
      if (key === ' ') chosen.has(cursor) ? chosen.delete(cursor) : chosen.add(cursor);
      if (key === 'a') {
        if (chosen.size === options.length) chosen.clear();
        else options.forEach((_, i) => chosen.add(i));
      }
      if ((key === '\r' || key === '\n') && chosen.size === 0) chosen.add(cursor);
      if (key === '\r' || key === '\n') {
        showCursor();
        stdin.setRawMode(false);
        stdin.removeListener('data', onKey);
        stdin.pause();
        clearLines(rendered.length);
        const names = [...chosen].map((i) => options[i].name).join(', ');
        stdout.write(`  ${c.bold}${c.cyan}${title}${c.reset} ${c.green}${names}${c.reset}\n\n`);
        resolve([...chosen].sort((a, b) => a - b));
        return;
      }
      clearLines(rendered.length);
      rendered = render();
      stdout.write(rendered.join('\n') + '\n');
    }

    stdin.on('data', onKey);
  });
}

// ── Text Input ─────────────────────────────────────────────────
function textInput(prompt) {
  return new Promise((resolve) => {
    const rl = process.stdin.isTTY
      ? readline.createInterface({ input: process.stdin, output: process.stdout })
      : getRL();
    rl.question(`  ${c.bold}${c.cyan}${prompt}${c.reset} ${c.yellow}`, (answer) => {
      process.stdout.write(c.reset);
      if (process.stdin.isTTY) rl.close();
      resolve(answer.trim());
    });
  });
}

// ── Progress Animation ─────────────────────────────────────────
function showProgress(text) {
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let i = 0;
  hideCursor();
  const id = setInterval(() => {
    process.stdout.write(`\r  ${c.cyan}${frames[i % frames.length]}${c.reset} ${text}`);
    i++;
  }, 80);
  return {
    stop(result) {
      clearInterval(id);
      process.stdout.write(`\r\x1b[2K`);
      process.stdout.write(`  ${c.green}✓${c.reset} ${result}\n`);
      showCursor();
    },
    fail(result) {
      clearInterval(id);
      process.stdout.write(`\r\x1b[2K`);
      process.stdout.write(`  ${c.red}✗${c.reset} ${result}\n`);
      showCursor();
    },
  };
}

// ── Banner ─────────────────────────────────────────────────────
function banner() {
  console.log();
  console.log(`  ${c.cyan}${c.bold}╔═══════════════════════════════════════════════════╗${c.reset}`);
  console.log(`  ${c.cyan}${c.bold}║${c.reset}  ${c.magenta}${c.bold}⚡ NestJS Best Practices${c.reset}  ${c.dim}Skill Installer${c.reset}      ${c.cyan}${c.bold}║${c.reset}`);
  const tagline = 'Version- & stack-aware rules for AI agents';
  console.log(`  ${c.cyan}${c.bold}║${c.reset}  ${c.dim}${tagline.padEnd(49)}${c.reset}${c.cyan}${c.bold}║${c.reset}`);
  console.log(`  ${c.cyan}${c.bold}╚═══════════════════════════════════════════════════╝${c.reset}`);
  console.log();
}

// ── Main ───────────────────────────────────────────────────────
async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.command === 'init') return init();
  if (args.command === 'help' || args.command === 'unknown') {
    usage();
    process.exit(args.command === 'help' ? 0 : 1);
  }

  banner();

  // Step 1: Pick agents (flags skip the prompts)
  let agents;
  let customPath = args.path;
  if (args.agents) {
    agents = args.agents.includes('all') ? AGENTS : args.agents.map((id) => AGENTS.find((a) => a.id === id));
    const unknown = args.agents.filter((id) => id !== 'all' && !AGENTS.some((a) => a.id === id));
    if (unknown.length) {
      console.log(`  ${c.red}✗${c.reset} Unknown agent id(s): ${unknown.join(', ')}`);
      usage();
      process.exit(1);
    }
  } else if (!customPath) {
    const options = [...AGENTS, CUSTOM];
    const picked = await multiSelect('Select your AI coding agents:', options);
    agents = picked.filter((i) => i < AGENTS.length).map((i) => AGENTS[i]);
    if (picked.includes(AGENTS.length)) {
      customPath = await textInput('Enter the full path to your skills directory:');
      if (!customPath) {
        console.log(`\n  ${c.red}✗${c.reset} No path provided. Exiting.\n`);
        process.exit(1);
      }
    }
  } else {
    agents = [];
  }

  // Step 2: Global or local
  let scope = args.scope;
  if (!scope && agents.length) {
    const scopeIndex = await select('Install scope:', SCOPE_OPTIONS);
    scope = scopeIndex === 1 ? 'local' : 'global';
  }
  const base = scope === 'local' ? process.cwd() : os.homedir();

  const targetPaths = agents.map((a) => skillPath(base, scope === 'local' ? a.local : a.global));
  const targetNames = agents.map((a) => (scope === 'local' ? `${a.name} (local)` : a.name));
  if (customPath) {
    targetPaths.push(path.join(path.resolve(customPath), SKILL_NAME));
    targetNames.push('Custom');
  }

  console.log();

  // Step 4: Install with progress
  let successCount = 0;
  for (let i = 0; i < targetPaths.length; i++) {
    const spinner = showProgress(`Installing for ${c.bold}${targetNames[i]}${c.reset}...`);
    try {
      // Small delay so the spinner is visible
      await new Promise((r) => setTimeout(r, 400));
      installTo(targetPaths[i]);
      spinner.stop(`Installed for ${c.bold}${targetNames[i]}${c.reset} ${c.dim}→ ${targetPaths[i]}${c.reset}`);
      successCount++;
    } catch (err) {
      spinner.fail(`Failed for ${targetNames[i]}: ${err.message}`);
    }
  }

  // Step 5: Summary
  console.log();
  if (successCount > 0) {
    console.log(`  ${c.green}${c.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${c.reset}`);
    console.log(`  ${c.green}${c.bold}✓ Installation complete!${c.reset}`);
    console.log(`  ${c.dim}Restart your agent or editor to activate the skill.${c.reset}`);
    console.log(`  ${c.green}${c.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${c.reset}`);
    console.log();
    console.log(`  ${c.dim}What's included:${c.reset}`);
    console.log(`  ${c.cyan}${countMd('rules/core')}${c.reset} core rule files ${c.dim}(every project)${c.reset}`);
    console.log(`  ${c.cyan}${countMd('rules/stacks')}${c.reset} stack rule files ${c.dim}(loaded only for the stacks you use)${c.reset}`);
    console.log();
    console.log(`  ${c.dim}Customize per project:${c.reset} ${c.cyan}npx ${SKILL_NAME}-skill init${c.reset}`);
    console.log();
    console.log(`  ${c.dim}GitHub: ${c.cyan}https://github.com/Ahmustufa/nestjs-best-practices-skill${c.reset}`);
  } else {
    console.log(`  ${c.red}${c.bold}✗ Installation failed.${c.reset}`);
    console.log(`  ${c.dim}Please check permissions and try again.${c.reset}`);
  }
  console.log();
  closeRL();
}

main().catch((err) => {
  showCursor();
  console.error(`\n  ${c.red}Error: ${err.message}${c.reset}\n`);
  process.exit(1);
});

// Always show cursor on exit
process.on('exit', showCursor);
process.on('SIGINT', () => { showCursor(); process.exit(0); });
