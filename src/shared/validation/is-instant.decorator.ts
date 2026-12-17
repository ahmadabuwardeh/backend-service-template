import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsDate } from 'class-validator';

// An RFC 3339 date-time, which OpenAPI calls `format: date-time`: a calendar date, `T`,
// a time with seconds and an optional fraction, then `Z` or an offset `±hh:mm`. The
// offset is what makes it one instant. A leap second (`:60`) does not match: a
// JavaScript Date cannot hold one.
const RFC_3339_DATE_TIME =
  /^(\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i;

function toInstant(value: unknown): Date | null {
  if (typeof value !== 'string') {
    return null;
  }

  const match = RFC_3339_DATE_TIME.exec(value);
  if (!match) {
    return null;
  }

  // Date moves a day its month lacks into the next month (2026-02-30 becomes 2 March),
  // so the calendar date must come back from a round trip unchanged.
  const calendarDate = match[1];
  if (!new Date(`${calendarDate}T00:00:00Z`).toISOString().startsWith(calendarDate)) {
    return null;
  }

  return new Date(value);
}

/**
 * For a request field that names a moment. An RFC 3339 date-time with an offset, such
 * as `2026-03-01T09:00:00Z` or `2026-03-01T12:00:00+03:00`, becomes the Date it names;
 * anything else fails validation, so a time without an offset is refused instead of
 * being read in the server's time zone. Add `@IsOptional()` when the field may be left
 * out or null.
 */
export function IsInstant(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) => toInstant(value) ?? value),
    IsDate({
      message:
        '$property must be an RFC 3339 date-time with an offset, such as 2026-03-01T09:00:00Z',
    }),
  );
}
