/**
 * Environment-variable helpers shared by every BC.
 *
 * The pattern they encode (carried from the reference implementation this template was
 * extracted from):
 *
 * - A feature/kill switch is on only when its variable is exactly `'true'` — `'1'`,
 *   `'yes'` and typos all read as off, so reaching a real external system always takes
 *   an unambiguous opt-in.
 * - A real adapter calls `requireEnv` in its constructor, so a missing value fails at
 *   module init — on deploy, where it is obvious — rather than at the first request.
 */

export function isFeatureEnabled(flag: string): boolean {
  return process.env[flag] === 'true';
}

export function requireEnv(name: string): string {
  const value = process.env[name];

  if (value === undefined || value.trim().length === 0) {
    throw new Error(`${name} is required when the matching feature is enabled`);
  }

  return value;
}
