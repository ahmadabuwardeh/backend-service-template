// Perf note for later: when the suite grows past a few hundred tests, swapping the
// ts-jest transform for @swc/jest typically cuts runtime 3-5× — worth doing before
// the pre-push gate starts to drag. Not worth the extra dependency at current size.
export default {
  collectCoverageFrom: [
    'src/**/*.ts',
    '!**/*.spec.ts',
    '!**/*.module.ts',
    '!**/*.interface.ts',
    '!src/shared/swagger/**/*.ts',
    '!src/main.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov'],
  testRegex: '.*\\.spec\\.ts$',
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
