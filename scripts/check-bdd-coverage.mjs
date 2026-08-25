#!/usr/bin/env node
/**
 * check-bdd-coverage.mjs — scenario ↔ test traceability.
 *
 * For every BC that has both `.github/skills/<bc>/bdd-scenarios.md` and
 * `src/<bc>/`, checks that each `Scenario:` has a matching test, where a match is:
 *
 *   1. an explicit annotation in bdd-scenarios.md on the line(s) after the
 *      scenario:  `# covered-by: <free text naming the spec/test>`  — used when a
 *      scenario is legitimately asserted in a different layer than its wording
 *      suggests (e.g. an adapter failure policy), or by an e2e spec; OR
 *   2. a fuzzy title match against every `it('...')` description in the BC's
 *      `*.spec.ts` files and `test/*.e2e-spec.ts` (token overlap).
 *
 * This closes the unverified link in DDD → BDD → TDD: without it, scenarios and
 * tests drift apart silently and the BDD files decay into documentation.
 *
 * Usage:
 *   node scripts/check-bdd-coverage.mjs [<bc-name>] [--strict]
 *
 * Default: report only, exit 0. With --strict: exit 1 if any scenario is uncovered
 * (the pre-push hook runs strict mode). The right response to a red run is to add the missing
 * test — or, when coverage genuinely lives elsewhere, an honest `# covered-by:`
 * annotation naming it, which a reviewer can then challenge.
 */

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const onlyBc = args.find((a) => !a.startsWith('--'));

const SKILLS_DIR = '.github/skills';
const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'when', 'should', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'with',
  'its', 'it', 'that', 'this', 'their', 'them', 'then', 'than', 'as',
  'by', 'at', 'from', 'into', 'about', 'does', 'do', 'did', 'has', 'have',
]);

/** Light stemmer: enough to make "archived"/"archive"/"archiving" collide. */
function stem(word) {
  let w = word;
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

function tokens(text) {
  return new Set(
    text
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2') // split camelCase (NotFound → Not Found)
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/[\s-]+/)
      .filter((t) => t.length > 1 && !STOPWORDS.has(t))
      .map(stem),
  );
}

function overlap(scenarioTokens, testTokens) {
  if (scenarioTokens.size === 0) return 0;
  let hit = 0;
  for (const t of scenarioTokens) if (testTokens.has(t)) hit++;
  return hit / scenarioTokens.size;
}

function walk(dir, suffix) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, suffix));
    else if (entry.endsWith(suffix)) out.push(full);
  }
  return out;
}

function scenariosOf(bddPath) {
  const lines = readFileSync(bddPath, 'utf8').split('\n');
  const scenarios = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*Scenario(?: Outline)?:\s*(.+?)\s*$/);
    if (!m) continue;
    // Look ahead for a `# covered-by:` annotation before the next Scenario/Feature.
    let coveredBy = null;
    for (let j = i + 1; j < lines.length; j++) {
      if (/^\s*(Scenario(?: Outline)?|## Feature):/.test(lines[j])) break;
      const c = lines[j].match(/^\s*#\s*covered-by:\s*(.+?)\s*$/);
      if (c) { coveredBy = c[1]; break; }
    }
    scenarios.push({ title: m[1], coveredBy });
  }
  return scenarios;
}

function testTitlesOf(bc) {
  const files = [...walk(join('src', bc), '.spec.ts'), ...walk('test', '.e2e-spec.ts')];
  const titles = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const m of source.matchAll(/\bit\(\s*(['"`])((?:\\.|(?!\1).)*)\1/gs)) {
      titles.push({ file, title: m[2] });
    }
  }
  return titles;
}

const MATCH_THRESHOLD = 0.4;

const bcs = existsSync(SKILLS_DIR)
  ? readdirSync(SKILLS_DIR).filter(
      (d) =>
        !d.startsWith('_') &&
        !d.startsWith('bc-') &&
        existsSync(join(SKILLS_DIR, d, 'bdd-scenarios.md')) &&
        existsSync(join('src', d)) &&
        (!onlyBc || d === onlyBc),
    )
  : [];

if (bcs.length === 0) {
  console.log(`check-bdd-coverage: no matching BCs found${onlyBc ? ` for '${onlyBc}'` : ''}.`);
  process.exit(0);
}

let uncoveredTotal = 0;

for (const bc of bcs) {
  const scenarios = scenariosOf(join(SKILLS_DIR, bc, 'bdd-scenarios.md'));
  const tests = testTitlesOf(bc).map((t) => ({ ...t, tokens: tokens(t.title) }));
  const uncovered = [];

  for (const scenario of scenarios) {
    if (scenario.coveredBy) continue;
    const st = tokens(scenario.title);
    let best = { score: 0, title: null };
    for (const test of tests) {
      const score = overlap(st, test.tokens);
      if (score > best.score) best = { score, title: test.title };
    }
    if (best.score < MATCH_THRESHOLD) {
      uncovered.push({ title: scenario.title, best });
    }
  }

  const covered = scenarios.length - uncovered.length;
  console.log(`\n${bc}: ${covered}/${scenarios.length} scenarios covered (${tests.length} tests)`);
  for (const u of uncovered) {
    uncoveredTotal++;
    console.log(`  UNCOVERED: "${u.title}"`);
    if (u.best.title) {
      console.log(`    closest test (${Math.round(u.best.score * 100)}%): "${u.best.title}"`);
    }
  }
  if (uncovered.length > 0) {
    console.log(
      `  → add the missing test(s), or annotate the scenario with '# covered-by: <where>' if it is asserted in another layer.`,
    );
  }
}

if (uncoveredTotal > 0 && strict) {
  console.log(`\ncheck-bdd-coverage: ${uncoveredTotal} uncovered scenario(s) — failing (--strict).`);
  process.exit(1);
}

console.log(`\ncheck-bdd-coverage: ${uncoveredTotal === 0 ? 'OK' : `${uncoveredTotal} uncovered (report mode)`}`);
