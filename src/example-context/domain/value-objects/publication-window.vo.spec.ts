import { PublicationWindow } from './publication-window.vo';

const at = (iso: string): Date => new Date(iso);

describe('PublicationWindow', () => {
  it('of should build a window when endsAt is after startsAt', () => {
    // Act
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), at('2026-03-08T00:00:00Z'));

    // Assert
    expect(window.startsAt.toISOString()).toBe('2026-03-01T00:00:00.000Z');
    expect(window.endsAt?.toISOString()).toBe('2026-03-08T00:00:00.000Z');
  });

  it('[ANN-04] of should build an open-ended window when endsAt is null', () => {
    // Act
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), null);

    // Assert
    expect(window.endsAt).toBeNull();
  });

  it('[ANN-03] of should throw when endsAt is before startsAt', () => {
    // Act & Assert
    expect(() =>
      PublicationWindow.of(at('2026-03-08T00:00:00Z'), at('2026-03-01T00:00:00Z')),
    ).toThrow(/endsAt after startsAt/);
  });

  it('of should throw when endsAt equals startsAt', () => {
    // Act & Assert — a zero-length window can never be active
    expect(() =>
      PublicationWindow.of(at('2026-03-01T00:00:00Z'), at('2026-03-01T00:00:00Z')),
    ).toThrow(/endsAt after startsAt/);
  });

  it('of should throw when a date is invalid', () => {
    // Act & Assert
    expect(() => PublicationWindow.of(new Date('nonsense'), null)).toThrow(/valid start date/);
    expect(() => PublicationWindow.of(at('2026-03-01T00:00:00Z'), new Date('nonsense'))).toThrow(
      /valid end date/,
    );
  });

  it('isActiveAt should return false before the window starts', () => {
    // Arrange
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), at('2026-03-08T00:00:00Z'));

    // Act & Assert
    expect(window.isActiveAt(at('2026-02-28T23:59:59Z'))).toBe(false);
  });

  it('isActiveAt should return true at the exact start instant', () => {
    // Arrange — half-open: the start boundary is inclusive
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), at('2026-03-08T00:00:00Z'));

    // Act & Assert
    expect(window.isActiveAt(at('2026-03-01T00:00:00Z'))).toBe(true);
  });

  it('isActiveAt should return false at the exact end instant', () => {
    // Arrange — half-open: the end boundary is exclusive, so adjacent windows never overlap
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), at('2026-03-08T00:00:00Z'));

    // Act & Assert
    expect(window.isActiveAt(at('2026-03-08T00:00:00Z'))).toBe(false);
  });

  it('[ANN-04] isActiveAt should return true long after the start when the window is open-ended', () => {
    // Arrange
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), null);

    // Act & Assert
    expect(window.isActiveAt(at('2030-01-01T00:00:00Z'))).toBe(true);
  });

  it('hasEndedBy should return true when the window is entirely in the past', () => {
    // Arrange
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), at('2026-03-08T00:00:00Z'));

    // Act & Assert
    expect(window.hasEndedBy(at('2026-03-08T00:00:00Z'))).toBe(true);
  });

  it('hasEndedBy should return false when the window is open-ended', () => {
    // Arrange
    const window = PublicationWindow.of(at('2026-03-01T00:00:00Z'), null);

    // Act & Assert
    expect(window.hasEndedBy(at('2030-01-01T00:00:00Z'))).toBe(false);
  });
});
