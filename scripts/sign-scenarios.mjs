#!/usr/bin/env node
/**
 * sign-scenarios.mjs — record a developer's approval of an area's BDD scenarios.
 *
 * Writes (or refreshes) the sign-off line at the top of
 * `.claude/skills/<area>/bdd-scenarios.md`:
 *
 *   > Signed off: <name>, <YYYY-MM-DD>, sha:<fingerprint>
 *
 * The fingerprint covers the behaviour only (features, scenarios, steps, example
 * tables — see scripts/lib/scenarios.mjs), and `npm run check:bdd -- --strict`
 * recomputes it on every push: scenarios edited after this line was written fail the
 * push until the developer approves the new version with this command.
 *
 * Running it is the approval, so it is made to be the developer's own act:
 *   - It shows what is being approved: the changes since the last sign-off, diffed
 *     against the approved version (a copy kept under the git dir at each sign-off
 *     here, or else the committed version whose fingerprint matches), or every
 *     feature and scenario title when there is no approved version to compare with
 *     (scripts/lib/approved-scenarios.mjs). `npm run diff:scenarios -- <area>` shows
 *     the same without signing.
 *   - It asks for a yes, and will not run without an interactive terminal, so a pipe
 *     cannot answer for the developer. In Claude Code, a PreToolUse hook
 *     (.claude/hooks/guard-sign-off.mjs) also refuses the command to the agent.
 *
 * Usage, in your own terminal:
 *   npm run sign:scenarios -- <area> [--by "<name>"]   # default name: git config user.name
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createInterface } from 'node:readline/promises';
import {
  git,
  keptCopy,
  scenariosFileOf,
  showChangesSinceSignOff,
} from './lib/approved-scenarios.mjs';
import { SIGN_OFF_LINE, readSignOff, scenarioFingerprint } from './lib/scenarios.mjs';

const args = process.argv.slice(2);
const byIndex = args.indexOf('--by');
const by = byIndex >= 0 ? args[byIndex + 1] : undefined;
const area = args.find((a, i) => !a.startsWith('--') && (byIndex < 0 || i !== byIndex + 1));

if (!area) {
  console.error('usage: npm run sign:scenarios -- <area> [--by "<name>"]');
  process.exit(2);
}

const file = scenariosFileOf(area);
if (!existsSync(file)) {
  console.error(`sign-scenarios: ${file} not found`);
  process.exit(2);
}

const name = by ?? (git(['config', 'user.name']) ?? '').trim();
if (!name) {
  console.error('sign-scenarios: no name — pass --by "<name>" or set git config user.name');
  process.exit(2);
}

const text = readFileSync(file, 'utf8');
const sha = scenarioFingerprint(text);
const previous = readSignOff(text);

if (previous?.sha === sha) {
  console.log(
    `sign-scenarios: ${file} is signed off as it stands (${previous.name}, ${previous.date}) — nothing to approve.`,
  );
  process.exit(0);
}

showChangesSinceSignOff(area, text, previous);

if (!process.stdin.isTTY) {
  console.error(
    `\nsign-scenarios: not signed — approval needs your own interactive terminal: npm run sign:scenarios -- ${area}`,
  );
  process.exit(1);
}

const prompt = createInterface({ input: process.stdin, output: process.stdout });
let answer = '';
try {
  answer = await prompt.question(`\nApprove these scenarios as "${name}"? [y/N] `);
} catch {
  // Ctrl+D or Ctrl+C at the prompt: no answer is a no.
}
prompt.close();
if (!/^y(es)?$/i.test(answer.trim())) {
  console.log('sign-scenarios: not signed.');
  process.exit(1);
}

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const line = `> Signed off: ${name}, ${date}, sha:${sha}`;

let next;
if (SIGN_OFF_LINE.test(text)) {
  next = text.replace(SIGN_OFF_LINE, () => line);
} else {
  const lines = text.split('\n');
  const title = lines.findIndex((l) => /^# /.test(l));
  if (title >= 0) lines.splice(title + 1, 0, '', line);
  else lines.unshift(line, '');
  next = lines.join('\n');
}

writeFileSync(file, next);

const kept = keptCopy(area, sha);
if (kept) {
  try {
    mkdirSync(dirname(kept), { recursive: true });
    writeFileSync(kept, next);
  } catch {
    // Only a convenience for the next sign-off's diff: the file's history is the fallback.
  }
}

console.log(`sign-scenarios: ${file}\n  ${line}`);
