/**
 * scenarios.mjs — the one definition of a scenario file's IDs and sign-off, shared by
 * check-bdd-coverage.mjs (verifies them) and sign-scenarios.mjs (writes the sign-off),
 * so the two can never disagree about what was approved.
 *
 * Scenario IDs link each scenario to the tests that assert it: `[<PREFIX>-<NN>]` at the
 * start of the scenario's title and at the start of each such test's title —
 * `Scenario: [ANN-03] …` and `it('[ANN-03] create should …')`. One prefix per area, a
 * short upper-case code from its domain; a test that asserts several scenarios starts
 * with each ID: `it('[ANN-11][ANN-12] …')`.
 *
 * Sign-off line, at the top of bdd-scenarios.md:
 *
 *   > Signed off: <name>, <YYYY-MM-DD>, sha:<fingerprint>
 *
 * The fingerprint covers the behaviour only: everything from the first `Feature:`
 * onwards except scenario IDs, comments (`#` lines — the WHY notes), HTML comments,
 * blockquotes, horizontal rules and blank lines, with whitespace normalised. Numbering
 * scenarios or editing a note never needs a new sign-off; editing a feature, scenario,
 * step or example table always does.
 */

import { createHash } from 'node:crypto';

export const SIGN_OFF_LINE = /^>\s*Signed off:\s*(.*)$/m;
const SIGN_OFF_PARTS = /^(.+?),\s*(\d{4}-\d{2}-\d{2})(?:,\s*sha:([0-9a-f]{12}))?\s*$/;
const GHERKIN_HEADING = /^#{1,6} (Feature|Rule|Background|Scenario)/;

const ID = '[A-Z][A-Z0-9]*-\\d+';
const LEADING_ID = new RegExp(`^\\[(${ID})\\]\\s*`);
const LEADING_IDS = new RegExp(`^(?:\\[${ID}\\]\\s*)+`);
const SCENARIO_LINE_ID = new RegExp(
  `^((?:#{1,6} )?Scenario(?: Outline| Template)?:) ?\\[${ID}\\] ?`,
);

/** @returns {{ id: string | null, title: string }} a scenario title split into its ID and the rest */
export function scenarioIdOf(title) {
  const match = title.match(LEADING_ID);
  return match ? { id: match[1], title: title.slice(match[0].length) } : { id: null, title };
}

/** @returns {string[]} the scenario IDs a test title starts with */
export function testIdsOf(title) {
  const lead = title.match(LEADING_IDS);
  return lead ? [...lead[0].matchAll(new RegExp(`\\[(${ID})\\]`, 'g'))].map((m) => m[1]) : [];
}

/** @returns {string} the prefix of a scenario ID: `ANN` for `ANN-03` */
export function idPrefixOf(id) {
  return id.slice(0, id.lastIndexOf('-'));
}

/** @returns {string} 12 hex chars identifying the scenarios' behavioural content */
export function scenarioFingerprint(text) {
  const lines = text.replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const start = lines.findIndex((line) => /^\s*(#{1,6}\s+)?Feature:/.test(line));
  const behaviour = (start < 0 ? [] : lines.slice(start))
    .map((line) => line.trim().replace(/\s+/g, ' ').replace(SCENARIO_LINE_ID, '$1 '))
    .filter(
      (line) =>
        line !== '' &&
        !line.startsWith('>') &&
        !/^[-*_=]{3,}$/.test(line) &&
        (!line.startsWith('#') || GHERKIN_HEADING.test(line)),
    );
  return createHash('sha256').update(behaviour.join('\n')).digest('hex').slice(0, 12);
}

/**
 * @returns {null | { name: string | null, date: string | null, sha: string | null }}
 *   null when the file has no sign-off line; null fields when the line is malformed
 *   or (sha) predates fingerprints.
 */
export function readSignOff(text) {
  const line = text.match(SIGN_OFF_LINE);
  if (!line) return null;
  const parts = line[1].match(SIGN_OFF_PARTS);
  if (!parts) return { name: null, date: null, sha: null };
  return { name: parts[1].trim(), date: parts[2], sha: parts[3] ?? null };
}
