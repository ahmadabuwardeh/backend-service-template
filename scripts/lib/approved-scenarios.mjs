/**
 * approved-scenarios.mjs — what an area's scenario sign-off approved, and what changed
 * since.
 *
 * Shared by sign-scenarios.mjs, which shows the changes before it asks for the
 * developer's approval, and diff-scenarios.mjs, which only shows them: what an agent
 * shows the developer is exactly what the sign-off will ask them to approve.
 *
 * The approved version is the copy kept under the git dir at each sign-off in this
 * clone, or else the committed version whose fingerprint matches the sign-off line.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { SIGN_OFF_LINE, scenarioFingerprint } from './scenarios.mjs';

const HISTORY_DEPTH = 200;
const TITLE = /^\s*(?:#{1,6}\s+)?(Feature|Rule|Scenario(?: Outline| Template)?):\s*(.*)$/;

/** An area's scenarios file, relative to the repository root. */
export function scenariosFileOf(area) {
  return join('.claude/skills', area, 'bdd-scenarios.md');
}

/** stdout of a git command, or null when it fails. */
export function git(gitArgs) {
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

/** Where this clone keeps a copy of each version signed here, by fingerprint. */
export function keptCopy(area, fingerprint) {
  const common = git(['rev-parse', '--git-common-dir']);
  return common ? resolve(common.trim(), 'sign-scenarios', area, `${fingerprint}.md`) : null;
}

/** The text approved under `fingerprint`: the kept copy, else the file's history. */
function approvedVersion(area, fingerprint) {
  const kept = keptCopy(area, fingerprint);
  if (kept && existsSync(kept)) return readFileSync(kept, 'utf8');
  const log = git([
    'log',
    '--follow',
    `--max-count=${HISTORY_DEPTH}`,
    '--format=%x00%H',
    '--name-only',
    '--',
    scenariosFileOf(area),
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

function showTitles(file, version, why) {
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

/**
 * Prints what signing `text` off approves: the changes since its sign-off `previous`
 * (readSignOff's result, null when there is none), or every feature and scenario title
 * when there is no approved version to compare with.
 */
export function showChangesSinceSignOff(area, text, previous) {
  const file = scenariosFileOf(area);
  const before = previous?.sha ? approvedVersion(area, previous.sha) : null;
  if (before !== null) {
    console.log(
      `Scenario changes in ${file} since the last sign-off (${previous.name}, ${previous.date}):\n`,
    );
    showChanges(before, text);
  } else if (!previous) {
    showTitles(file, text, 'this is its first sign-off.');
  } else if (!previous.sha) {
    showTitles(
      file,
      text,
      'its sign-off has no fingerprint, so there is no approved version to compare with.',
    );
  } else {
    showTitles(
      file,
      text,
      `the approved version (sha:${previous.sha}) is not in this clone, so the changes cannot be shown.`,
    );
  }
}
