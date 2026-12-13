#!/usr/bin/env node
/**
 * list-open-items.mjs — the live queue of open decisions.
 *
 * Open questions deliberately live WHERE THEIR CONTEXT LIVES — as `[OPEN · owner]`
 * markers in BC skill files, ACL docs and briefs, and as `Status: Open` findings in
 * persisted review reports. A central registry would drift from those tags within a
 * week; this script generates the consolidated view on demand instead, so the tags
 * stay the single source of truth.
 *
 * Usage:
 *   npm run list:open                 # everything, grouped by location
 *   npm run list:open -- --owner Product
 *   npm run list:open -- example-context   # one BC / path fragment
 *
 * Marker grammar:  [OPEN]  or  [OPEN · <owner>]  (owner strongly encouraged —
 * ownerless items are flagged, because a question nobody owns is a question
 * nobody answers).
 *
 * Closing an item = remove the tag AND log the conclusion in the BC's
 * agent-decisions.md (Asked → Findings → Decision) in the same task. The decision
 * log is where closed questions go to be remembered; this report is where open
 * ones go to be seen.
 *
 * Skipped: `.github/skills/_template/` (placeholders) and the process-skill
 * folders (`bc-*`) — their [OPEN] mentions are instructions, not items — and every
 * `bc-brief.md` inside a skill folder: once bootstrapped, a brief is frozen
 * provenance that is never edited again, so its tags could never be closed.
 * bc-bootstrap carries each of its open questions into a living file (or closes it
 * in agent-decisions.md); draft briefs under `docs/briefs/` are still scanned.
 * Markers wrapped in backticks (`[OPEN]`) are treated as prose about the convention.
 */

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const args = process.argv.slice(2);
const ownerFilter = (() => {
  const index = args.indexOf('--owner');
  return index >= 0 ? args[index + 1]?.toLowerCase() : undefined;
})();
const pathFilter = args.find((a) => !a.startsWith('--') && a !== ownerFilter);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (entry.endsWith('.md')) out.push(full);
  }
  return out;
}

// Process skills and the template contain [OPEN] as instructions/examples, not
// items. Add new process-skill folders here when they are created.
const NON_BC_FOLDERS = new Set([
  '_template',
  'bc-refinement',
  'bc-enhancement',
  'bc-review',
  'bc-bootstrap',
  'bc-decompose',
  'diff-cleanup',
]);

const files = [...walk('.github/skills'), ...walk('docs')].filter((file) => {
  const skillFolder = file.match(/\.github\/skills\/([^/]+)\//)?.[1];
  if (skillFolder && NON_BC_FOLDERS.has(skillFolder)) return false;
  if (skillFolder && basename(file) === 'bc-brief.md') return false;
  return !pathFilter || file.includes(pathFilter);
});

const MARKER = /\[OPEN(?:\s*·\s*([^\]]+))?\]/g;
const items = [];

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const inReviews = file.includes('/reviews/');

  lines.forEach((line, i) => {
    // `[OPEN]` in backticks = prose about the convention, not an item.
    const stripped = line.replace(/`[^`]*`/g, '');

    for (const m of stripped.matchAll(MARKER)) {
      items.push({
        file,
        line: i + 1,
        owner: m[1]?.trim() ?? null,
        text: line.trim().slice(0, 140),
      });
    }

    // Persisted review findings still marked open.
    if (inReviews && /status:\s*open\b/i.test(stripped)) {
      items.push({ file, line: i + 1, owner: 'review finding', text: line.trim().slice(0, 140) });
    }
  });
}

const filtered = ownerFilter
  ? items.filter((item) => (item.owner ?? '').toLowerCase().includes(ownerFilter))
  : items;

if (filtered.length === 0) {
  console.log('No open items found.' + (ownerFilter || pathFilter ? ' (filters applied)' : ''));
  process.exit(0);
}

const byFile = new Map();
for (const item of filtered) {
  if (!byFile.has(item.file)) byFile.set(item.file, []);
  byFile.get(item.file).push(item);
}

let ownerless = 0;
for (const [file, fileItems] of byFile) {
  console.log(`\n${file}`);
  for (const item of fileItems) {
    const owner = item.owner ?? (ownerless++, '⚠ NO OWNER');
    console.log(`  L${item.line} · ${owner}`);
    console.log(`    ${item.text}`);
  }
}

const owners = [...new Set(filtered.map((item) => item.owner).filter(Boolean))];
console.log(`\n─ ${filtered.length} open item(s) across ${byFile.size} file(s)`);
if (owners.length) console.log(`─ owners: ${owners.join(' · ')}`);
if (ownerless) {
  console.log(`─ ⚠ ${ownerless} item(s) have no owner — assign one: [OPEN · <owner>]`);
}
