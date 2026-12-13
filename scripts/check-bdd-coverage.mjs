#!/usr/bin/env node
/**
 * check-bdd-coverage.mjs — scenario ↔ test traceability, and the scenario sign-off.
 *
 * For every area that has `.claude/skills/<area>/bdd-scenarios.md` AND code — under
 * `src/<area>/`, or at the path prefixes `.claude/skill-map.conf` maps to it — checks
 * the two things below. The area's tests are the `*.spec.ts` files under those
 * paths (plus any `<area>.tests = <prefix>` map line, for a codebase that keeps tests
 * apart from code) and its own e2e specs (`test/<area>*.e2e-spec.ts`, `test/<area>/`).
 *
 *   1. Coverage: each `Scenario:` has a matching test, where a match is
 *      a. an explicit annotation in bdd-scenarios.md on the line(s) after the
 *         scenario:  `# covered-by: <file>.spec ("<exact test title>")`  — used when a
 *         scenario is legitimately asserted in a different layer than its wording
 *         suggests (e.g. an adapter failure policy), or by an e2e spec. The annotation
 *         is verified: every `<name>.spec` / `<name>.e2e-spec` it names must be one of
 *         the area's test files, and every "double-quoted" title must be an existing
 *         `it('...')` in them — so deleting or renaming the test breaks the annotation
 *         instead of leaving the scenario "covered" forever; OR
 *      b. a fuzzy title match against every `it('...')` description in the area's
 *         tests — token overlap.
 *   2. Sign-off: the file carries `> Signed off: <name>, <date>, sha:<fingerprint>` and
 *      the fingerprint still matches the scenarios (see scripts/lib/scenarios.mjs).
 *      Scenarios edited after their approval fail until the developer approves the
 *      new version by running `npm run sign:scenarios -- <area>`.
 *
 * This closes the unverified links in DDD → BDD → TDD: without it, scenarios and
 * tests drift apart silently, the BDD files decay into documentation, and the
 * scenarios drift toward whatever the code happens to do.
 *
 * Usage:
 *   node scripts/check-bdd-coverage.mjs [<area>] [--strict]
 *
 * Default: report only, exit 0. With --strict: exit 1 on any problem in an enforced
 * area (the pre-push hook runs strict mode). The right response to a red run is to add
 * the missing test — or, when coverage genuinely lives elsewhere, an honest
 * `# covered-by:` annotation naming it, which a reviewer can then challenge.
 *
 * Adoption ratchet: an area whose bdd-scenarios.md contains
 * `<!-- bdd-coverage: lenient -->` is reported but not enforced. Existing codebases
 * mark newly documented areas lenient, then delete the marker area by area once their
 * tests match (docs/adopting-in-existing-project.md).
 */

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { readSignOff, scenarioFingerprint } from './lib/scenarios.mjs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const onlyBc = args.find((a) => !a.startsWith('--'));

const SKILLS_DIR = '.claude/skills';
const MAP_FILE = '.claude/skill-map.conf';
const LENIENT_MARKER = /<!--\s*bdd-coverage:\s*lenient\s*-->/;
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
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return out;
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, suffix));
    else if (entry.endsWith(suffix)) out.push(full);
  }
  return out;
}

/**
 * area → path prefixes declared in the map file (same grammar as check-skill-sync.sh):
 * `<area>` and `<area>.fe` lines locate its code, `<area>.tests` lines its tests when
 * they live apart from the code. All of them are where the area's specs are looked for.
 */
function readSkillMap() {
  const map = new Map();
  if (!existsSync(MAP_FILE)) return map;
  for (const raw of readFileSync(MAP_FILE, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const separator = line.indexOf('=');
    const area = line.slice(0, separator).trim().replace(/\.(fe|tests)$/, '');
    const prefix = line.slice(separator + 1).trim().split(/\s+/)[0];
    if (!area || !prefix) continue;
    if (!map.has(area)) map.set(area, []);
    map.get(area).push(prefix);
  }
  return map;
}

function scenariosOf(text) {
  const lines = text.split('\n');
  const scenarios = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*Scenario(?: Outline)?:\s*(.+?)\s*$/);
    if (!m) continue;
    // Look ahead for a `# covered-by:` annotation before the next Scenario/Feature.
    let coveredBy = null;
    for (let j = i + 1; j < lines.length; j++) {
      if (/^\s*(Scenario(?: Outline)?|## Feature):/.test(lines[j])) break;
      const c = lines[j].match(/^\s*#\s*covered-by:\s*(.+?)\s*$/);
      if (c) {
        coveredBy = { text: c[1], line: j + 1 };
        break;
      }
    }
    scenarios.push({ title: m[1], line: i + 1, coveredBy });
  }
  return scenarios;
}

function testsIn(files) {
  const tests = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const m of source.matchAll(/\bit\(\s*(['"`])((?:\\.|(?!\1).)*)\1/gs)) {
      tests.push({ file, title: m[2] });
    }
  }
  return tests;
}

/** Problems with a `# covered-by:` annotation; empty when every claim checks out. */
function verifyCoveredBy(annotation, testFiles, tests) {
  const problems = [];
  const named = [...annotation.matchAll(/[\w.-]+\.(?:e2e-)?spec\b/g)].map((m) => m[0]);
  if (named.length === 0) {
    return ['names no spec file — write it as: # covered-by: <file>.spec ("<test title>")'];
  }
  const resolved = [];
  for (const name of named) {
    const files = testFiles.filter((file) => basename(file).replace(/\.ts$/, '') === name);
    if (files.length === 0) {
      problems.push(`names ${name}, which is not one of this area's test files`);
    }
    resolved.push(...files);
  }
  for (const [, title] of annotation.matchAll(/"([^"]+)"/g)) {
    const found = tests.some((t) => resolved.includes(t.file) && t.title === title);
    if (!found) {
      problems.push(
        `quotes "${title}", but no it('...') with that title exists in ${named.join(' / ')}`,
      );
    }
  }
  return problems;
}

const MATCH_THRESHOLD = 0.4;
const skillMap = readSkillMap();
const roots = new Set([
  'src',
  'test',
  ...[...skillMap.values()].flat().map((p) => p.split('/')[0]),
]);
const unitSpecs = [...roots].flatMap((root) => walk(root, '.spec.ts'));
const e2eSpecs = [...roots].flatMap((root) => walk(root, '.e2e-spec.ts'));

const areas = existsSync(SKILLS_DIR)
  ? readdirSync(SKILLS_DIR).filter(
      (d) =>
        !d.startsWith('_') &&
        existsSync(join(SKILLS_DIR, d, 'bdd-scenarios.md')) &&
        (!onlyBc || d === onlyBc),
    )
  : [];

if (areas.length === 0) {
  console.log(
    `check-bdd-coverage: no areas with scenarios found${onlyBc ? ` for '${onlyBc}'` : ''}.`,
  );
  process.exit(0);
}

let enforcedProblems = 0;
let reportedProblems = 0;

for (const area of areas) {
  const prefixes = [
    ...(existsSync(join('src', area)) ? [`src/${area}/`] : []),
    ...(skillMap.get(area) ?? []),
  ];
  if (prefixes.length === 0) {
    console.log(`\n${area}: scenarios only, no code yet — not checked`);
    continue;
  }

  const bddPath = join(SKILLS_DIR, area, 'bdd-scenarios.md');
  const text = readFileSync(bddPath, 'utf8');
  const lenient = LENIENT_MARKER.test(text);
  const testFiles = [
    ...unitSpecs.filter((file) => prefixes.some((prefix) => file.startsWith(prefix))),
    ...e2eSpecs.filter((file) => {
      const name = basename(file);
      return (
        name.startsWith(`${area}.`) ||
        name.startsWith(`${area}-`) ||
        file.startsWith(join('test', area) + '/') ||
        prefixes.some((prefix) => file.startsWith(prefix))
      );
    }),
  ];
  const tests = testsIn(testFiles).map((t) => ({ ...t, tokens: tokens(t.title) }));
  const scenarios = scenariosOf(text);
  const problems = [];

  let covered = 0;
  for (const scenario of scenarios) {
    if (scenario.coveredBy) {
      const bad = verifyCoveredBy(scenario.coveredBy.text, testFiles, tests);
      if (bad.length === 0) {
        covered++;
        continue;
      }
      problems.push(
        ...bad.map(
          (b) => `BAD covered-by (line ${scenario.coveredBy.line}, "${scenario.title}"): ${b}`,
        ),
      );
      continue;
    }
    const st = tokens(scenario.title);
    let best = { score: 0, title: null };
    for (const test of tests) {
      const score = overlap(st, test.tokens);
      if (score > best.score) best = { score, title: test.title };
    }
    if (best.score >= MATCH_THRESHOLD) {
      covered++;
      continue;
    }
    problems.push(
      `UNCOVERED: "${scenario.title}"` +
        (best.title
          ? `\n    closest test (${Math.round(best.score * 100)}%): "${best.title}"`
          : ''),
    );
  }

  const signOff = readSignOff(text);
  const signCommand = `npm run sign:scenarios -- ${area}`;
  let signOffNote;
  if (!signOff) {
    signOffNote = 'not signed off';
    problems.push(`SIGN-OFF missing: the developer approves by running ${signCommand}`);
  } else if (!signOff.sha) {
    signOffNote = 'sign-off incomplete';
    problems.push(
      `SIGN-OFF malformed or without fingerprint: the developer re-approves by running ${signCommand}`,
    );
  } else if (signOff.sha !== scenarioFingerprint(text)) {
    signOffNote = 'sign-off out of date';
    problems.push(
      `SIGN-OFF out of date: the scenarios changed after ${signOff.name}'s approval ` +
        `on ${signOff.date}. Show the developer the diff; they approve by running ${signCommand}`,
    );
  } else {
    signOffNote = `signed off ${signOff.date} by ${signOff.name}`;
  }

  console.log(
    `\n${area}${lenient ? ' (lenient — reported, not enforced)' : ''}: ` +
      `${covered}/${scenarios.length} scenarios covered (${tests.length} tests) · ${signOffNote}`,
  );
  for (const problem of problems) console.log(`  ${problem}`);
  if (problems.some((p) => p.startsWith('UNCOVERED') || p.startsWith('BAD'))) {
    console.log(
      '  → add the missing test(s), or, if a scenario is asserted in another layer, annotate it:\n' +
        '    # covered-by: <file>.spec ("<exact test title>")',
    );
  }
  if (lenient) reportedProblems += problems.length;
  else enforcedProblems += problems.length;
}

const total = enforcedProblems + reportedProblems;
if (enforcedProblems > 0 && strict) {
  console.log(`\ncheck-bdd-coverage: ${enforcedProblems} problem(s) — failing (--strict).`);
  process.exit(1);
}

console.log(
  `\ncheck-bdd-coverage: ${
    total === 0
      ? 'OK'
      : enforcedProblems > 0
        ? `${total} problem(s) (report mode)`
        : `OK — ${reportedProblems} problem(s) in lenient areas, not enforced`
  }`,
);
