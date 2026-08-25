// Layer boundary: domain/ imports NOTHING from application/, infrastructure/ or
// presentation/. A domain error is a plain Error — HTTP exception classes belong to
// the layers that speak HTTP.

/**
 * The half-open interval `[startsAt, endsAt)` during which a published announcement is
 * visible. `endsAt` is null for an open-ended announcement.
 *
 * A true VO per the VO Discipline rule: it earns a class because it carries a
 * validation invariant (`endsAt` must be after `startsAt`) and behaviour
 * (`isActiveAt`). A plain wrapper with neither would stay a `type` alias.
 *
 * `now` is always caller-supplied — never `new Date()` internally — so the VO stays
 * deterministic and testable.
 */
export class PublicationWindow {
  private constructor(
    /** Inclusive. */
    readonly startsAt: Date,
    /** Exclusive. Null means the announcement never expires. */
    readonly endsAt: Date | null,
  ) {}

  static of(startsAt: Date, endsAt: Date | null): PublicationWindow {
    if (Number.isNaN(startsAt.getTime())) {
      throw new Error('PublicationWindow requires a valid start date');
    }

    if (endsAt !== null && Number.isNaN(endsAt.getTime())) {
      throw new Error('PublicationWindow requires a valid end date when one is given');
    }

    if (endsAt !== null && endsAt.getTime() <= startsAt.getTime()) {
      throw new Error(
        `PublicationWindow requires endsAt after startsAt, received ${startsAt.toISOString()}..${endsAt.toISOString()}`,
      );
    }

    return new PublicationWindow(startsAt, endsAt);
  }

  /** Whether the window covers `now`. Half-open: active at `startsAt`, expired at `endsAt`. */
  isActiveAt(now: Date): boolean {
    if (now.getTime() < this.startsAt.getTime()) {
      return false;
    }

    return this.endsAt === null || now.getTime() < this.endsAt.getTime();
  }

  /** Whether the window is entirely in the past — there is no instant left to publish for. */
  hasEndedBy(now: Date): boolean {
    return this.endsAt !== null && this.endsAt.getTime() <= now.getTime();
  }
}
