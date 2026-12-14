// Perf note for later: when the suite grows past a few hundred tests, swapping the
// ts-jest transform for @swc/jest typically cuts runtime 3-5× — worth doing before
// the pre-push gate starts to drag. Not worth the extra dependency at current size.

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The coverage bar (CLAUDE.md § Unit Testing Standards): every bounded context — each
// src/<bc>/ with a skill folder — keeps COVERAGE_MIN percent of its statements and
// lines covered, measured on its own so one well-tested BC cannot carry another.
// `npm run test:cov` fails below it, and the pre-push hook runs it.
const COVERAGE_MIN = 80;

// BCs not held to the bar yet: areas documented while adopting the methodology whose
// tests are still catching up (docs/adopting-in-existing-project.md). Delete a name
// once its BC reaches the bar; a BC built with /bc-bootstrap never appears here.
const COVERAGE_EXEMPT: string[] = [];

// Paths are relative to the project root, where npm runs scripts: under Node's own
// TypeScript support this file loads as an ES module, which has no __dirname.
const gatedContexts = existsSync('src')
  ? readdirSync('src', { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => existsSync(join('.claude/skills', name, 'SKILL.md')))
      .filter((name) => !COVERAGE_EXEMPT.includes(name))
  : [];

export default {
  // What counts toward the bar: the code a BC must test. Keep these exclusions in step
  // with sonar.coverage.exclusions in sonar-project.properties.
  collectCoverageFrom: [
    'src/**/*.ts',
    '!**/*.spec.ts',
    '!**/*.module.ts',
    '!**/*.interface.ts',
    '!src/**/domain/ports/**',
    '!src/**/domain/enums/**',
    '!src/**/infrastructure/models/**',
    '!src/shared/swagger/**/*.ts',
    '!src/main.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov'],
  coverageThreshold: Object.fromEntries(
    gatedContexts.map((bc) => [`./src/${bc}/`, { statements: COVERAGE_MIN, lines: COVERAGE_MIN }]),
  ),
  testRegex: '.*\\.spec\\.ts$',
  // Claude Code keeps worktree sessions under .claude/worktrees/: full copies of this
  // repo, whose tests are theirs to run, not this checkout's.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/\\.claude/'],
  modulePathIgnorePatterns: ['<rootDir>/\\.claude/'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  moduleNameMapper: {
    '^src/(.*)$': '<rootDir>/src/$1',
  },
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js', 'json'],
  rootDir: './',
  forceExit: true,
  detectOpenHandles: true,
  testTimeout: 10000,
  verbose: true,
};
