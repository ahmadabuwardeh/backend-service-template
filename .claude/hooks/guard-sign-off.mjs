#!/usr/bin/env node
/**
 * guard-sign-off.mjs — PreToolUse hook: the agent never signs scenarios off.
 *
 * `npm run sign:scenarios` (scripts/sign-scenarios.mjs) writes the line that records a
 * person's approval of an area's scenarios, `> Signed off: <name>, <date>, sha:<…>`.
 * Written by an agent, that line would forge the approval, so this hook refuses:
 *
 *   - a Bash or terminal command that runs the sign-off, or whose text holds a sign-off
 *     line (`Signed off:`, then `sha:` on the same line), as an echo or a sed would.
 *     Commands that only mention the script (a grep, a git diff) pass; one that quotes
 *     the command or the line, such as a commit message, is refused too: rephrase it.
 *   - an Edit, MultiEdit or Write of an area's `.claude/skills/<area>/bdd-scenarios.md`
 *     that leaves a sign-off line the file did not have. Keeping the line or removing
 *     it passes, and so does every other file: docs and templates may quote the line.
 *
 * These are text checks: they stop the line being written in passing, not by a script
 * built to evade them. The sign script also refuses to run without an interactive
 * terminal, a second lock on the command. The hook imports nothing from scripts/, so
 * moving a script cannot disable it. On unreadable input it allows the call.
 */

import { readFileSync } from 'node:fs';

const RUNS_SIGN_OFF = [
  /\b(?:npm|pnpm|yarn|bun)\b[^\n;&|]*\bsign:scenarios\b/,
  /\b(?:node|bun|deno|tsx)\b[^\n;&|]*\bsign-scenarios\.mjs\b/,
];

/** A sign-off line in a command, written out or assembled from variables. */
const HOLDS_SIGN_OFF = /Signed off:[^\n]*sha:/;

/** An area's scenarios: the files check-bdd-coverage.mjs reads the sign-off from. */
const SCENARIO_FILE = /(?:^|\/)\.claude\/skills\/[^/]+\/bdd-scenarios\.md$/;

/** Sign-off lines, as SIGN_OFF_LINE in scripts/lib/scenarios.mjs reads them. */
const SIGN_OFF_LINES = /^>\s*Signed off:.*$/gm;

const FILE_TOOLS = new Set(['Edit', 'MultiEdit', 'Write']);

const RUN_REFUSAL =
  "The scenario sign-off records the developer's own approval, so only they run it, " +
  'in their own terminal. Show them the scenarios and ask them to run ' +
  '`npm run sign:scenarios -- <area>`. To read or search the script, use the Read or ' +
  'Grep tools; to change text that only mentions the command, use the Edit tool.';

const LINE_REFUSAL =
  "A sign-off line records the developer's own approval of the scenarios, so only " +
  'their run of `npm run sign:scenarios -- <area>` writes it. Keep the line as it is, ' +
  'or remove it, and ask them to run the sign-off.';

const LINE_IN_COMMAND_REFUSAL =
  `${LINE_REFUSAL} To read or search for the line, use the Read or Grep tools; to ` +
  'quote it in a doc, use the Edit tool.';

/** The sign-off lines in a text, whitespace normalised. */
function signOffLinesOf(text) {
  return (text.match(SIGN_OFF_LINES) ?? []).map((line) => line.trim().replace(/\s+/g, ' '));
}

/** The file's text once the call has run, or null for input this hook does not know. */
function textAfter(tool, toolInput, before) {
  if (tool === 'Write') return typeof toolInput.content === 'string' ? toolInput.content : null;
  const edits = tool === 'MultiEdit' ? toolInput.edits : [toolInput];
  if (!Array.isArray(edits)) return null;
  let text = before;
  for (const edit of edits) {
    if (typeof edit?.old_string !== 'string' || typeof edit?.new_string !== 'string') return null;
    text = edit.replace_all
      ? text.split(edit.old_string).join(edit.new_string)
      : text.replace(edit.old_string, () => edit.new_string);
  }
  return text;
}

function refusalOfFileTool(tool, toolInput) {
  const file = toolInput.file_path;
  if (typeof file !== 'string' || !SCENARIO_FILE.test(file.replaceAll('\\', '/'))) return null;
  let before = '';
  try {
    before = readFileSync(file, 'utf8');
  } catch {
    // No file yet: every sign-off line in it is new.
  }
  const after = textAfter(tool, toolInput, before);
  if (after === null) return null;
  const kept = new Set(signOffLinesOf(before));
  return signOffLinesOf(after).some((line) => !kept.has(line)) ? LINE_REFUSAL : null;
}

function refusalOfCommand(toolInput) {
  const command =
    typeof toolInput.command === 'string' ? toolInput.command : JSON.stringify(toolInput);
  if (RUNS_SIGN_OFF.some((pattern) => pattern.test(command))) return RUN_REFUSAL;
  if (HOLDS_SIGN_OFF.test(command)) return LINE_IN_COMMAND_REFUSAL;
  return null;
}

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}
const tool = input?.tool_name;
const toolInput = input?.tool_input ?? {};
const reason = FILE_TOOLS.has(tool)
  ? refusalOfFileTool(tool, toolInput)
  : refusalOfCommand(toolInput);

if (reason) {
  const decision = {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  };
  process.stdout.write(`${JSON.stringify(decision)}\n`);
}
