#!/usr/bin/env node
/**
 * drift-report.mjs — changes made outside agent turns, for the Session Start Protocol
 * in CLAUDE.md.
 *
 * Specs drift from code mostly through changes no agent saw: a hand edit, a pulled
 * merge, another session's work. Three hooks in .claude/settings.json surface them, so
 * nobody has to remember what changed or hunt for a commit hash:
 *
 *   record — Stop: at the end of every agent turn, snapshot the working tree (tracked
 *            and untracked files, .gitignore respected) as a git tree, and keep it
 *            with HEAD in <git dir>/claude-drift.json.
 *   report — SessionStart and UserPromptSubmit: snapshot again and, when anything
 *            differs from the last turn's snapshot, add to Claude's context the files
 *            that changed, the commits made since, and the one `git diff <before>
 *            <after>` that shows all of it, committed or not. Each change is reported
 *            once per session; at session start a clean check says so in one line.
 *
 * Snapshots go through a throwaway copy of the index, so the real index, the working
 * tree and every ref stay untouched; the only trace is git objects for changed files,
 * which git's garbage collection removes. A failure prints nothing and exits 0: this
 * hook never blocks a turn or a prompt.
 */

import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const MAX_FILES = 40;
const MAX_COMMITS = 15;
const NO_BASELINE =
  'Drift check: no earlier agent turn is recorded in this clone, so changes made ' +
  'outside agent sessions cannot be listed yet. Ask the developer the manual-changes ' +
  'question in CLAUDE.md § Session Start Protocol.';

function git(cwd, args, env = process.env) {
  return execFileSync('git', args, {
    cwd,
    env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trimEnd();
}

/** git() for questions whose answer may be "no": null instead of a throw. */
function gitOrNull(cwd, args) {
  try {
    return git(cwd, args);
  } catch {
    return null;
  }
}

/** The working tree as a git tree id, written through a throwaway copy of the index. */
function snapshot(root) {
  const dir = mkdtempSync(join(tmpdir(), 'claude-drift-'));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') };
    const index = resolve(root, git(root, ['rev-parse', '--git-path', 'index']));
    // Starting from the real index keeps git's stat cache: only changed files get hashed.
    if (existsSync(index)) copyFileSync(index, env.GIT_INDEX_FILE);
    git(root, ['add', '--all', '--', '.'], env);
    return git(root, ['write-tree'], env);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const headOf = (root) => gitOrNull(root, ['rev-parse', '--verify', '--quiet', 'HEAD']);
const markerFile = (root) =>
  resolve(root, git(root, ['rev-parse', '--git-path', 'claude-drift.json']));

function readMarker(root) {
  try {
    return JSON.parse(readFileSync(markerFile(root), 'utf8'));
  } catch {
    return null;
  }
}

function writeMarker(root, marker) {
  writeFileSync(markerFile(root), `${JSON.stringify(marker)}\n`);
}

function stamp(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function record(root) {
  writeMarker(root, { head: headOf(root), tree: snapshot(root), at: new Date().toISOString() });
}

/** Commits reachable from `to` but not from `from`, newest first, marking pushed ones. */
function commitsSince(root, from, to) {
  if (!to || from === to) return { lines: [], moved: false };
  const known = from !== null && gitOrNull(root, ['cat-file', '-e', `${from}^{commit}`]) !== null;
  const range = known ? `${from}..${to}` : to;
  const total = Number(gitOrNull(root, ['rev-list', '--count', range]) ?? 0);
  const local = new Set(
    (gitOrNull(root, ['rev-list', range, '--not', '--remotes']) ?? '').split('\n'),
  );
  const log = gitOrNull(root, [
    'log',
    `--max-count=${MAX_COMMITS}`,
    '--format=%H %h %s (%an)',
    range,
  ]);
  const lines = (log ?? '')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [full, ...rest] = line.split(' ');
      return `  ${rest.join(' ')}${local.has(full) ? '' : ' [on remote]'}`;
    });
  if (total > MAX_COMMITS) lines.push(`  … and ${total - MAX_COMMITS} more`);
  const moved = known && gitOrNull(root, ['merge-base', '--is-ancestor', from, to]) === null;
  return { lines: lines.length ? [`Commits since then (${total}):`, ...lines] : [], moved };
}

function report(root, input) {
  const event = input.hook_event_name === 'UserPromptSubmit' ? 'UserPromptSubmit' : 'SessionStart';
  const atStart = event === 'SessionStart';
  // A compaction happens mid-turn: that turn's own edits are not drift.
  if (atStart && input.source === 'compact') return null;

  const marker = readMarker(root);
  const now = { head: headOf(root), tree: snapshot(root) };

  if (!marker) {
    writeMarker(root, { ...now, at: new Date().toISOString() });
    return atStart ? { event, context: NO_BASELINE } : null;
  }
  if (now.tree === marker.tree) {
    if (now.head !== marker.head) writeMarker(root, { ...marker, head: now.head });
    const clean = `Drift check: nothing changed outside agent turns since ${stamp(marker.at)}.`;
    return atStart ? { event, context: clean } : null;
  }
  const session = input.session_id ?? null;
  if (marker.reported?.session === session && marker.reported?.tree === now.tree) return null;

  const lines = [
    `Drift check: changes since the last agent turn ended (${stamp(marker.at)}), made by ` +
      'hand, by a pull or merge, by another session, or by a turn that was interrupted. ' +
      'Classify them before new work: CLAUDE.md § Session Start Protocol.',
  ];
  const nameStatus = gitOrNull(root, [
    'diff',
    '--name-status',
    '--find-renames',
    marker.tree,
    now.tree,
  ]);
  const files = (nameStatus ?? '').split('\n').filter(Boolean);
  if (nameStatus === null) {
    lines.push(
      "The last turn's snapshot is gone from the object store, so the files cannot be " +
        'listed: compare with `git status` and the commits below.',
    );
  } else {
    lines.push(`Files (${files.length}):`);
    for (const file of files.slice(0, MAX_FILES)) lines.push(`  ${file.split('\t').join('  ')}`);
    if (files.length > MAX_FILES) lines.push(`  … and ${files.length - MAX_FILES} more`);
  }
  const commits = commitsSince(root, marker.head, now.head);
  lines.push(...commits.lines);
  if (commits.moved) {
    lines.push(
      'HEAD is on a different line of history than at the last turn (a branch switch or a rebase).',
    );
  }
  if (nameStatus !== null) {
    lines.push(
      `Every change, committed or not: git diff ${marker.tree.slice(0, 12)} ${now.tree.slice(0, 12)}`,
    );
  }

  writeMarker(root, { ...marker, reported: { session, tree: now.tree } });
  const notice =
    nameStatus === null
      ? 'Drift check: the working tree changed outside agent turns.'
      : `Drift check: ${files.length} file(s) changed outside agent turns since ${stamp(marker.at)}.`;
  return { event, context: lines.join('\n'), notice };
}

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  // No hook input (a manual run): defaults apply.
}

try {
  const root = git(input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd(), [
    'rev-parse',
    '--show-toplevel',
  ]);
  if (process.argv[2] === 'record') record(root);
  if (process.argv[2] === 'report') {
    const result = report(root, input);
    if (result) {
      const output = {
        hookSpecificOutput: { hookEventName: result.event, additionalContext: result.context },
      };
      if (result.notice) output.systemMessage = result.notice;
      process.stdout.write(`${JSON.stringify(output)}\n`);
    }
  }
} catch {
  // Never block a turn or a prompt.
}
