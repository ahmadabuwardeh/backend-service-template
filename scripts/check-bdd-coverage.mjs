#!/usr/bin/env node
/**
 * check-bdd-coverage.mjs — scenario ↔ test traceability, and the scenario sign-off.
 *
 * For every area that has `.claude/skills/<area>/bdd-scenarios.md`, checks the two
 * things below. Until the area has code — under `src/<area>/`, or at the path prefixes
 * `.claude/skill-map.conf` maps to it — that is the scenarios alone: their IDs and the
 * sign-off, which /bc-bootstrap confirms before any code is written. The area's tests
 * are the `*.spec.ts` files under those paths (plus any `<area>.tests = <prefix>` map
 * line, for a codebase that keeps tests apart from code) and the e2e specs named after
 * it (`test/<area>.e2e-spec.ts`, `test/<area>-*.e2e-spec.ts` unless a longer area name
 * fits, `test/<area>/`). In them, a test is an `it` or `test` call, `.each` forms
 * included, with a literal title.
 *
 *   1. Coverage, by scenario ID (scripts/lib/scenarios.mjs). Each scenario's title
 *      starts with its ID — `Scenario: [ANN-03] A window that ends before it starts is
 *      rejected` — and so does the title of every test that asserts it, in whatever
 *      layer the test lives: `it('[ANN-03] create should throw BadRequest when …')`. A
 *      scenario is covered when at least one of the area's tests carries its ID and
 *      asserts it; a skipped, todo or failing test covers nothing. The
 *      check also fails on a scenario without an ID, an ID used twice, an area whose
 *      IDs mix prefixes or share one with another area, a test carrying an ID that no
 *      scenario has (a removed scenario's leftover, or a typo), and a leftover
 *      `# covered-by:` annotation (retired: the ID in the test's title replaces it).
 *   2. Sign-off: the file carries `> Signed off: <name>, <date>, sha:<fingerprint>` and
 *      the fingerprint still matches the scenarios (IDs are not part of it). Scenarios
 *      edited after their approval fail until the developer approves the new version
 *      by running `npm run sign:scenarios -- <area>`.
 *
 * This closes the unverified links in DDD → BDD → TDD: without it, scenarios and
 * tests drift apart silently, the BDD files decay into documentation, and the
 * scenarios drift toward whatever the code happens to do.
 *
 * Usage:
 *   node scripts/check-bdd-coverage.mjs [<area>] [--strict]
 *
 * Default: report only, exit 0. With --strict: exit 1 on any problem in an enforced
 * area (the pre-push hook runs strict mode). The right response to an uncovered
 * scenario is the missing test, its title starting with the scenario's ID.
 *
 * Adoption ratchet: an area whose bdd-scenarios.md contains
 * `<!-- bdd-coverage: lenient -->` is reported but not enforced. Existing codebases
 * mark newly documented areas lenient, then delete the marker area by area once their
 * tests match (docs/adopting-in-existing-project.md).
 */

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import ts from 'typescript';
import {
  idPrefixOf,
  readSignOff,
  scenarioFingerprint,
  scenarioIdOf,
  testIdsOf,
} from './lib/scenarios.mjs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const onlyBc = args.find((a) => !a.startsWith('--'));

const SKILLS_DIR = '.claude/skills';
const MAP_FILE = '.claude/skill-map.conf';
const LENIENT_MARKER = /<!--\s*bdd-coverage:\s*lenient\s*-->/;
const SCENARIO_LINE = /^\s*(?:#{1,6}\s+)?Scenario(?: Outline| Template)?:\s*(.*?)\s*$/;
const COVERED_BY_LINE = /^\s*#\s*covered-by:/;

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
    const area = line
      .slice(0, separator)
      .trim()
      .replace(/\.(fe|tests)$/, '');
    const prefix = line
      .slice(separator + 1)
      .trim()
      .split(/\s+/)[0];
    if (!area || !prefix) continue;
    if (!map.has(area)) map.set(area, []);
    map.get(area).push(prefix);
  }
  return map;
}

/** The lines of a scenarios file with HTML comments blanked out, so line numbers hold. */
function linesOf(text) {
  return text.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, '')).split('\n');
}

/** @returns {{ id: string | null, title: string, line: number }[]} */
function scenariosOf(text) {
  const scenarios = [];
  linesOf(text).forEach((line, index) => {
    const match = line.match(SCENARIO_LINE);
    if (match) scenarios.push({ ...scenarioIdOf(match[1]), line: index + 1 });
  });
  return scenarios;
}

/**
 * The area an e2e spec is named after: `<area>.e2e-spec.ts`, `<area>-<more>.e2e-spec.ts`
 * or a file under `test/<area>/`. The longest area name that fits wins, so
 * `billing-reports.e2e-spec.ts` belongs to billing-reports, not billing — its tests
 * carry billing-reports' IDs.
 */
function e2eAreaOf(file) {
  const name = basename(file);
  const fits = allAreas.filter(
    (area) =>
      name.startsWith(`${area}.`) ||
      name.startsWith(`${area}-`) ||
      file.startsWith(join('test', area) + '/'),
  );
  return fits.sort((a, b) => b.length - a.length)[0] ?? null;
}

/** Functions that declare a test, Jest's focused and skipped aliases included. */
const TEST_FUNCTIONS = new Set(['it', 'test', 'fit', 'xit', 'xtest']);

/**
 * Names that make a test assert nothing about the behaviour: it is skipped, a
 * placeholder, or passes only when its assertion fails. `.only` is not one: the test
 * runs, and /diff-cleanup removes strays.
 */
const NOT_ASSERTING = new Set(['xit', 'xtest', 'skip', 'todo', 'failing']);

/** `it.only.each` → ['it', 'only', 'each']; null for anything but a chain of names. */
function nameChainOf(node) {
  if (ts.isIdentifier(node)) return [node.text];
  if (!ts.isPropertyAccessExpression(node)) return null;
  const head = nameChainOf(node.expression);
  return head && [...head, node.name.text];
}

/** A test's title, when it is a string or template literal. */
function literalTitleOf(node, source) {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) return node.getText(source).slice(1, -1);
  return null;
}

/**
 * The test a call declares, or null: `it('…')`, `test('…')` and their modifiers, or
 * `it.each(table)('…')` and ``it.each`table`('…')``, where the title is the outer call's.
 */
function testOf(call, source) {
  const inner = call.expression;
  const viaEach = ts.isCallExpression(inner) || ts.isTaggedTemplateExpression(inner);
  const callee = ts.isCallExpression(inner)
    ? inner.expression
    : ts.isTaggedTemplateExpression(inner)
      ? inner.tag
      : inner;
  const chain = nameChainOf(callee);
  if (!chain || !TEST_FUNCTIONS.has(chain[0]) || viaEach !== (chain.at(-1) === 'each')) {
    return null;
  }
  const title = literalTitleOf(call.arguments[0], source);
  if (title === null) return null;
  return { title, asserts: !chain.some((name) => NOT_ASSERTING.has(name)) };
}

/**
 * Every test in the files, with the scenario IDs its title starts with. The files are
 * parsed rather than pattern-matched, so a commented-out test, a title inside a string
 * and a regex's `.test()` are not tests.
 */
function testsIn(files) {
  const tests = [];
  for (const file of files) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
    const visit = (node) => {
      if (ts.isCallExpression(node)) {
        const test = testOf(node, source);
        if (test) tests.push({ file, ...test, ids: testIdsOf(test.title) });
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return tests;
}

const skillMap = readSkillMap();
const roots = new Set([
  'src',
  'test',
  ...[...skillMap.values()].flat().map((p) => p.split('/')[0]),
]);
const unitSpecs = [...roots].flatMap((root) => walk(root, '.spec.ts'));
const e2eSpecs = [...roots].flatMap((root) => walk(root, '.e2e-spec.ts'));

const allAreas = existsSync(SKILLS_DIR)
  ? readdirSync(SKILLS_DIR).filter(
      (d) => !d.startsWith('_') && existsSync(join(SKILLS_DIR, d, 'bdd-scenarios.md')),
    )
  : [];
const areas = allAreas.filter((d) => !onlyBc || d === onlyBc);

if (areas.length === 0) {
  console.log(
    `check-bdd-coverage: no areas with scenarios found${onlyBc ? ` for '${onlyBc}'` : ''}.`,
  );
  process.exit(0);
}

const scenarioTexts = new Map(
  allAreas.map((area) => [area, readFileSync(join(SKILLS_DIR, area, 'bdd-scenarios.md'), 'utf8')]),
);

/** ID prefix → the areas whose scenarios use it, across every area, checked or not. */
const prefixUsers = new Map();
for (const [area, text] of scenarioTexts) {
  for (const { id } of scenariosOf(text)) {
    if (!id) continue;
    const prefix = idPrefixOf(id);
    if (!prefixUsers.has(prefix)) prefixUsers.set(prefix, new Set());
    prefixUsers.get(prefix).add(area);
  }
}

let enforcedProblems = 0;
let reportedProblems = 0;

for (const area of areas) {
  const prefixes = [
    ...(existsSync(join('src', area)) ? [`src/${area}/`] : []),
    ...(skillMap.get(area) ?? []),
  ];

  const text = scenarioTexts.get(area);
  const lenient = LENIENT_MARKER.test(text);
  const scenarios = scenariosOf(text);
  const problems = [];

  const byId = new Map();
  for (const scenario of scenarios) {
    if (!scenario.id) {
      problems.push(
        `MISSING ID (line ${scenario.line}): "${scenario.title}" — start the title with ` +
          `the area's next unused ID: Scenario: [<PREFIX>-<NN>] ${scenario.title}`,
      );
    } else if (byId.has(scenario.id)) {
      problems.push(
        `DUPLICATE ID [${scenario.id}]: lines ${byId.get(scenario.id).line} and ${scenario.line}`,
      );
    } else {
      byId.set(scenario.id, scenario);
    }
  }

  const areaPrefixes = [...new Set([...byId.keys()].map(idPrefixOf))];
  if (areaPrefixes.length > 1) {
    problems.push(`MIXED PREFIXES: ${areaPrefixes.join(', ')} — an area's IDs share one prefix`);
  }
  for (const prefix of areaPrefixes) {
    const others = [...prefixUsers.get(prefix)].filter((other) => other !== area);
    if (others.length > 0) {
      problems.push(
        `SHARED PREFIX ${prefix}: also used by ${others.join(', ')} — each area needs its own`,
      );
    }
  }

  let coverageNote = `${scenarios.length} scenarios, no code yet — coverage is not checked`;
  if (prefixes.length > 0) {
    const testFiles = [
      ...unitSpecs.filter((file) => prefixes.some((prefix) => file.startsWith(prefix))),
      ...e2eSpecs.filter(
        (file) => e2eAreaOf(file) === area || prefixes.some((prefix) => file.startsWith(prefix)),
      ),
    ];
    const tests = testsIn(testFiles);

    const carriers = new Map();
    for (const test of tests) {
      for (const id of test.ids) {
        if (!carriers.has(id)) carriers.set(id, []);
        carriers.get(id).push(test);
      }
    }

    let covered = 0;
    for (const [id, scenario] of byId) {
      const carrying = carriers.get(id) ?? [];
      if (carrying.some((test) => test.asserts)) {
        covered++;
      } else {
        problems.push(
          `UNCOVERED [${id}] (line ${scenario.line}): "${scenario.title}" — ` +
            (carrying.length > 0
              ? `the only tests starting with [${id}] are skipped, todo or expected to fail`
              : `no test title in this area starts with [${id}]`),
        );
      }
    }
    for (const [id, tagged] of carriers) {
      if (byId.has(id)) continue;
      for (const test of tagged) {
        problems.push(
          `UNKNOWN ID [${id}] in ${test.file}: "${test.title}" — no scenario has this ID ` +
            '(a removed scenario’s leftover, or a typo)',
        );
      }
    }

    const taggedTests = tests.filter((test) => test.ids.length > 0).length;
    coverageNote =
      `${covered}/${scenarios.length} scenarios covered ` +
      `(${taggedTests} of ${tests.length} tests carry an ID)`;
  }

  linesOf(text).forEach((line, index) => {
    if (COVERED_BY_LINE.test(line)) {
      problems.push(
        `RETIRED covered-by (line ${index + 1}): start the covering test's title with the ` +
          `scenario's ID instead, and delete the annotation`,
      );
    }
  });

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
        `on ${signOff.date}. Show the developer the diff (npm run diff:scenarios -- ${area}); ` +
        `they approve by running ${signCommand}`,
    );
  } else {
    signOffNote = `signed off ${signOff.date} by ${signOff.name}`;
  }

  console.log(
    `\n${area}${lenient ? ' (lenient — reported, not enforced)' : ''}: ` +
      `${coverageNote} · ${signOffNote}`,
  );
  for (const problem of problems) console.log(`  ${problem}`);
  if (problems.some((p) => /^(MISSING|UNCOVERED|UNKNOWN|RETIRED)/.test(p))) {
    console.log(
      '  → a scenario and every test that asserts it start their titles with the same ID:\n' +
        `    Scenario: [${areaPrefixes[0] ?? '<PREFIX>'}-01] …   it('[${areaPrefixes[0] ?? '<PREFIX>'}-01] <method> should …')`,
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
