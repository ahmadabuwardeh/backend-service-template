import { plainToInstance } from 'class-transformer';
import { IsOptional, validateSync } from 'class-validator';

import { IsInstant } from './is-instant.decorator';

class Window {
  @IsInstant()
  startsAt: Date;
}

class OpenEndedWindow {
  @IsOptional()
  @IsInstant()
  endsAt?: Date | null;
}

const messageFor = (field: string): string =>
  `${field} must be an RFC 3339 date-time with an offset, such as 2026-03-01T09:00:00Z`;

/** What the global ValidationPipe does with a request body: transform, then validate. */
function read<T extends object>(
  target: new () => T,
  body: Record<string, unknown>,
): { value: T; errors: string[] } {
  const value = plainToInstance(target, body);
  const errors = validateSync(value).flatMap((error) => Object.values(error.constraints ?? {}));

  return { value, errors };
}

describe('IsInstant', () => {
  it.each([
    ['a UTC time', '2026-03-01T09:00:00Z', '2026-03-01T09:00:00.000Z'],
    ['a time with a positive offset', '2026-03-01T12:00:00+03:00', '2026-03-01T09:00:00.000Z'],
    ['a time with a negative offset', '2026-03-01T04:00:00-05:00', '2026-03-01T09:00:00.000Z'],
    ['a time at offset -00:00', '2026-03-01T09:00:00-00:00', '2026-03-01T09:00:00.000Z'],
    ['a time with a tenth of a second', '2026-03-01T09:00:00.5Z', '2026-03-01T09:00:00.500Z'],
    ['a time in microseconds', '2026-03-01T12:00:00.123456+03:00', '2026-03-01T09:00:00.123Z'],
    ['a time with a lowercase t and z', '2026-03-01t09:00:00z', '2026-03-01T09:00:00.000Z'],
    ['29 February of a leap year', '2028-02-29T09:00:00Z', '2028-02-29T09:00:00.000Z'],
  ])(
    'IsInstant should convert the value to the instant it names when it is %s',
    (_case, input, instant) => {
      // Act
      const { value, errors } = read(Window, { startsAt: input });

      // Assert
      expect(errors).toEqual([]);
      expect(value.startsAt).toBeInstanceOf(Date);
      expect(value.startsAt.toISOString()).toBe(instant);
    },
  );

  it.each([
    ['a time without an offset', '2026-03-01T09:00:00'],
    ['a date without a time', '2026-03-01'],
    ['a time without seconds', '2026-03-01T09:00Z'],
    ['a time after a space instead of T', '2026-03-01 09:00:00Z'],
    ['a local format', '12/17/2026 09:00'],
    ['free text', 'March 1, 2026'],
    ['30 February', '2026-02-30T09:00:00Z'],
    ['31 April', '2026-04-31T09:00:00Z'],
    ['29 February outside a leap year', '2026-02-29T09:00:00Z'],
    ['hour 24', '2026-03-01T24:00:00Z'],
    ['a leap second', '2026-06-30T23:59:60Z'],
    ['an offset without a colon', '2026-03-01T12:00:00+0300'],
    ['an offset without minutes', '2026-03-01T12:00:00+03'],
    ['a six-digit year', '+002026-03-01T09:00:00Z'],
    ['an empty string', ''],
    ['a number', 1772355600000],
    ['a boolean', true],
    ['null', null],
  ])('IsInstant should fail validation when the value is %s', (_case, input) => {
    // Act
    const { errors } = read(Window, { startsAt: input });

    // Assert
    expect(errors).toEqual([messageFor('startsAt')]);
  });

  describe('with @IsOptional()', () => {
    it('IsInstant should leave the field unset when the value is missing', () => {
      // Act
      const { value, errors } = read(OpenEndedWindow, {});

      // Assert
      expect(errors).toEqual([]);
      expect(value.endsAt).toBeUndefined();
    });

    it('IsInstant should keep null when the value is null', () => {
      // Act
      const { value, errors } = read(OpenEndedWindow, { endsAt: null });

      // Assert
      expect(errors).toEqual([]);
      expect(value.endsAt).toBeNull();
    });

    it('IsInstant should name the field it guards when the value is no instant', () => {
      // Act
      const { errors } = read(OpenEndedWindow, { endsAt: '2026-03-08T09:00:00' });

      // Assert
      expect(errors).toEqual([messageFor('endsAt')]);
    });
  });
});
