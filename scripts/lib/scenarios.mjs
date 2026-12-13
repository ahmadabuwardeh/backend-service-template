/**
 * scenarios.mjs — the one definition of a scenario file's sign-off, shared by
 * check-bdd-coverage.mjs (verifies it) and sign-scenarios.mjs (writes it), so the two
 * can never disagree about what was approved.
 *
 * Sign-off line, at the top of bdd-scenarios.md:
 *
 *   > Signed off: <name>, <YYYY-MM-DD>, sha:<fingerprint>
 *
 * The fingerprint covers the behaviour only: everything from the first `Feature:`
 * onwards except comments (`#` lines — the WHY notes and `# covered-by:`
 * annotations), HTML comments, blockquotes, horizontal rules and blank lines, with
 * whitespace normalised. Editing an annotation or a note never needs a new sign-off;
 * editing a feature, scenario, step or example table always does.
 */

import { createHash } from 'node:crypto';

export const SIGN_OFF_LINE = /^>\s*Signed off:\s*(.*)$/m;
const SIGN_OFF_PARTS = /^(.+?),\s*(\d{4}-\d{2}-\d{2})(?:,\s*sha:([0-9a-f]{12}))?\s*$/;
const GHERKIN_HEADING = /^#{1,6} (Feature|Rule|Background|Scenario)/;

/** @returns {string} 12 hex chars identifying the scenarios' behavioural content */
export function scenarioFingerprint(text) {
  const lines = text.replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const start = lines.findIndex((line) => /^\s*(#{1,6}\s+)?Feature:/.test(line));
  const behaviour = (start < 0 ? [] : lines.slice(start))
    .map((line) => line.trim().replace(/\s+/g, ' '))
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
