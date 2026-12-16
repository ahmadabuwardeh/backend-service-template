#!/usr/bin/env node
/**
 * diff-scenarios.mjs — what the next scenario sign-off would approve, shown without
 * signing.
 *
 * Prints exactly what `npm run sign:scenarios -- <area>` shows before it asks for the
 * developer's yes (scripts/lib/approved-scenarios.mjs): the changes in
 * `.claude/skills/<area>/bdd-scenarios.md` since its last sign-off, diffed against the
 * approved version, or every feature and scenario title when there is no approved
 * version to compare with. `git diff` compares with the last commit instead, and shows
 * nothing for a file that was never committed.
 *
 * The process skills run it to show the developer the scenario changes before asking
 * for their sign-off. It never signs, so the sign-off guard lets an agent run it.
 *
 * Usage:
 *   npm run diff:scenarios -- <area>
 */

import { existsSync, readFileSync } from 'node:fs';
import { scenariosFileOf, showChangesSinceSignOff } from './lib/approved-scenarios.mjs';
import { readSignOff, scenarioFingerprint } from './lib/scenarios.mjs';

const area = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!area) {
  console.error('usage: npm run diff:scenarios -- <area>');
  process.exit(2);
}

const file = scenariosFileOf(area);
if (!existsSync(file)) {
  console.error(`diff-scenarios: ${file} not found`);
  process.exit(2);
}

const text = readFileSync(file, 'utf8');
const previous = readSignOff(text);
if (previous?.sha === scenarioFingerprint(text)) {
  console.log(
    `diff-scenarios: ${file} is signed off as it stands (${previous.name}, ${previous.date}) — nothing to approve.`,
  );
} else {
  showChangesSinceSignOff(area, text, previous);
  console.log(
    `\nThe developer approves them by running, in their own terminal: npm run sign:scenarios -- ${area}`,
  );
}
