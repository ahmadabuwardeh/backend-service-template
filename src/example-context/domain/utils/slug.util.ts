// Layer boundary: domain/utils holds PURE functions only — no imports from
// application/, infrastructure/ or presentation/, no framework, no I/O, no clock.

/**
 * Derives a URL-safe slug from an announcement title.
 *
 * Returns `null` — never an empty string — when the title contains nothing
 * slug-worthy (all punctuation, all whitespace). Null means "this announcement has
 * no slug"; an empty string would silently produce broken URLs downstream.
 */
export function toSlug(title: string): string | null {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug.length > 0 ? slug : null;
}
