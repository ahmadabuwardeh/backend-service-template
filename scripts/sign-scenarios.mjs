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
 *     feature and scenario title when there is no approved version to compare with.
 *   - It asks for a yes, and will not run without an interactive terminal, so a pipe
 *     cannot answer for the developer. In Claude Code, a PreToolUse hook
 *     (.claude/hooks/guard-sign-off.mjs) also refuses the command to the agent.
 *
 * Usage, in your own terminal:
 *   npm run sign:scenarios -- <area> [--by "<name>"]   # default name: git config user.name
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { SIGN_OFF_LINE, readSignOff, scenarioFingerprint } from './lib/scenarios.mjs';

const HISTORY_DEPTH = 200;
const TITLE = /^\s*(?:#{1,6}\s+)?(Feature|Rule|Scenario(?: Outline| Template)?):\s*(.*)$/;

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

/** stdout of a git command, or null when it fails. */
function git(gitArgs) {
  try {
    return execFileSync('git', gitArgs, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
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

/** Where this clone keeps a copy of each version signed here, by fingerprint. */
function keptCopy(fingerprint) {
  const common = git(['rev-parse', '--git-common-dir']);
  return common ? resolve(common.trim(), 'sign-scenarios', area, `${fingerprint}.md`) : null;
}

/** The text approved under `fingerprint`: the kept copy, else the file's history. */
function approvedVersion(fingerprint) {
  const kept = keptCopy(fingerprint);
  if (kept && existsSync(kept)) return readFileSync(kept, 'utf8');
  const log = git([
    'log',
    '--follow',
    `--max-count=${HISTORY_DEPTH}`,
    '--format=%x00%H',
    '--name-only',
    '--',
    file,
  ]);
  for (const entry of (log ?? '').split('\0')) {
    const [commit, ...paths] = entry.split('\n').filter(Boolean);
    const path = paths.at(-1);
    if (!commit || !path) continue;
    const version = git(['show', `${commit}:${path}`]);
    if (version !== null && scenarioFingerprint(version) === fingerprint) return version;
  }
  return null;
}

const WITHOUT_SIGN_OFF = new RegExp(`${SIGN_OFF_LINE.source}\\n?`, 'm');
const comparable = (version) => `${version.replace(WITHOUT_SIGN_OFF, '').trimEnd()}\n`;

function showChanges(before, after) {
  const dir = mkdtempSync(join(tmpdir(), 'sign-scenarios-'));
  try {
    writeFileSync(join(dir, 'signed-off'), comparable(before));
    writeFileSync(join(dir, 'now'), comparable(after));
    spawnSync('git', ['--no-pager', 'diff', '--no-index', '--no-prefix', 'signed-off', 'now'], {
      cwd: dir,
      stdio: 'inherit',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function showTitles(version, why) {
  const titles = version
    .split('\n')
    .map((line) => line.match(TITLE))
    .filter(Boolean);
  const scenarios = titles.filter(([, keyword]) => keyword.startsWith('Scenario')).length;
  console.log(
    `${file}: ${why}\nYou are approving all ${scenarios} scenarios — read them in the file, not only these titles:\n`,
  );
  for (const [, keyword, title] of titles) {
    console.log(`${keyword === 'Feature' ? '  ' : '      '}${keyword}: ${title}`);
  }
}

const before = previous?.sha ? approvedVersion(previous.sha) : null;
if (before !== null) {
  console.log(
    `Scenario changes in ${file} since the last sign-off (${previous.name}, ${previous.date}):\n`,
  );
  showChanges(before, text);
} else if (!previous) {
  showTitles(text, 'this is its first sign-off.');
} else if (!previous.sha) {
  showTitles(
    text,
    'its sign-off has no fingerprint, so there is no approved version to compare with.',
  );
} else {
  showTitles(
    text,
    `the approved version (sha:${previous.sha}) is not in this clone, so the changes cannot be shown.`,
  );
}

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

const kept = keptCopy(sha);
if (kept) {
  try {
    mkdirSync(dirname(kept), { recursive: true });
    writeFileSync(kept, next);
  } catch {
    // Only a convenience for the next sign-off's diff: the file's history is the fallback.
  }
}

console.log(`sign-scenarios: ${file}\n  ${line}`);
