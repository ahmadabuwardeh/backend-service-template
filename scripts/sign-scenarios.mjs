#!/usr/bin/env node
/**
 * sign-scenarios.mjs — record a human's approval of an area's BDD scenarios.
 *
 * Writes (or refreshes) the sign-off line at the top of
 * `.claude/skills/<area>/bdd-scenarios.md`:
 *
 *   > Signed off: <name>, <YYYY-MM-DD>, sha:<fingerprint>
 *
 * The fingerprint covers the behaviour only (features, scenarios, steps, example
 * tables — see scripts/lib/scenarios.mjs), and `npm run check:bdd -- --strict`
 * recomputes it on every push: scenarios edited after this line was written fail the
 * push until someone approves the new version and this command runs again.
 *
 * The DEVELOPER runs it, after reading the exact scenarios in the file: running it is
 * the approval. An agent never runs it on the developer's behalf — the line is the
 * only evidence the gate happened, so it must be a human act (in the Claude Code CLI,
 * `! npm run sign:scenarios -- <area>` at the prompt runs it without leaving the session).
 *
 * Usage:
 *   npm run sign:scenarios -- <area> [--by "<name>"]   # default name: git config user.name
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SIGN_OFF_LINE, scenarioFingerprint } from './lib/scenarios.mjs';

const args = process.argv.slice(2);
const byIndex = args.indexOf('--by');
const by = byIndex >= 0 ? args[byIndex + 1] : undefined;
const area = args.find((a, i) => !a.startsWith('--') && (byIndex < 0 || i !== byIndex + 1));

if (!area) {
  console.error('usage: npm run sign:scenarios -- <area> [--by "<name>"]');
  process.exit(2);
}

const file = join('.claude/skills', area, 'bdd-scenarios.md');
if (!existsSync(file)) {
  console.error(`sign-scenarios: ${file} not found`);
  process.exit(2);
}

const text = readFileSync(file, 'utf8');
const sha = scenarioFingerprint(text);

function gitUserName() {
  try {
    return execFileSync('git', ['config', 'user.name'], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

const name = by ?? gitUserName();
if (!name) {
  console.error('sign-scenarios: no name — pass --by "<name>" or set git config user.name');
  process.exit(2);
}

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const line = `> Signed off: ${name}, ${date}, sha:${sha}`;

let next;
if (SIGN_OFF_LINE.test(text)) {
  next = text.replace(SIGN_OFF_LINE, line);
} else {
  const lines = text.split('\n');
  const title = lines.findIndex((l) => /^# /.test(l));
  if (title >= 0) lines.splice(title + 1, 0, '', line);
  else lines.unshift(line, '');
  next = lines.join('\n');
}

writeFileSync(file, next);
console.log(`sign-scenarios: ${file}\n  ${line}`);
