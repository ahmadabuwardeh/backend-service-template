#!/usr/bin/env node
/**
 * guard-sign-off.mjs — PreToolUse hook: the agent never runs the scenario sign-off.
 *
 * `npm run sign:scenarios` writes the line that records a person's approval of an
 * area's scenarios (scripts/sign-scenarios.mjs). Run by an agent, it would forge that
 * approval, so this hook refuses any command that runs it. Commands that only mention
 * the script (a grep, a git diff) pass; one that contains the words
 * `npm run sign:scenarios` without running them, such as a commit message, is refused
 * too: rephrase it.
 *
 * The script also refuses to run without an interactive terminal, so this hook is the
 * first of two locks. On unreadable input it allows the call.
 */

import { readFileSync } from 'node:fs';

const RUNS_SIGN_OFF = [
  /\b(?:npm|pnpm|yarn|bun)\b[^\n;&|]*\bsign:scenarios\b/,
  /\b(?:node|bun|deno|tsx)\b[^\n;&|]*\bsign-scenarios\.mjs\b/,
];

let command;
try {
  const toolInput = JSON.parse(readFileSync(0, 'utf8')).tool_input ?? {};
  command = typeof toolInput.command === 'string' ? toolInput.command : JSON.stringify(toolInput);
} catch {
  process.exit(0);
}

if (RUNS_SIGN_OFF.some((pattern) => pattern.test(command))) {
  const decision = {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason:
        "The scenario sign-off records the developer's own approval, so only they run it, " +
        'in their own terminal. Show them the scenarios and ask them to run ' +
        '`npm run sign:scenarios -- <area>`. To read or search the script, use the Read or ' +
        'Grep tools; to change text that only mentions the command, use the Edit tool.',
    },
  };
  process.stdout.write(`${JSON.stringify(decision)}\n`);
}
