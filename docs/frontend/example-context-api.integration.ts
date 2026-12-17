/**
 * <Service Name> — Example Context (Announcements) API integration (frontend)
 *
 * Base URL: `${API_BASE_URL}/v1/announcements`
 * Auth: session cookies (`credentials: 'include'`) — same as other tenant routes.
 *   TEMPLATE NOTE: the backend reference implementation currently takes the acting
 *   user from an `x-user-id` header as a placeholder for real auth. Replace this
 *   note with your real mechanism when the auth BC exists.
 *
 * Copy this file into the frontend repo and wire `request` to your HTTP client (fetch/axios).
 *
 * ── Who can access Announcements ─────────────────────────────────────────────
 *
 * • **Read (GET list / GET by id):** any authenticated role.
 * • **Write (POST create / POST publish / DELETE archive):** requires the
 *   `manage:announcements` capability. Hide the create/publish/archive controls for
 *   roles that lack it, and treat an API 403 as a fallback guard rather than the
 *   primary control.
 *
 * ── Important ────────────────────────────────────────────────────────────────
 *
 * • **Publish is idempotent.** Re-publishing an already-published announcement
 *   returns 200 with the unchanged announcement — a retry after a lost response is
 *   safe and must not be surfaced as an error.
 * • **Archive is a soft delete and it is terminal.** DELETE returns 204, the row
 *   survives server-side, and the announcement disappears from every default read.
 *   There is no restore. Confirm before archiving.
 * • **Archived reads as gone.** GET by id on an archived announcement is 404. The
 *   default list excludes ARCHIVED; pass `status=ARCHIVED` to see them.
 * • **`endsAt: null` means open-ended**, not "unknown". Render "no end date", never
 *   an epoch date. The window is half-open: active at `startsAt`, expired at
 *   `endsAt` exactly.
 * • **Send window boundaries as instants with an offset.** `startsAt` and `endsAt`
 *   take an RFC 3339 date-time with `Z` or `±hh:mm`, seconds included, such as
 *   `2026-03-01T09:00:00Z` or `2026-03-01T12:00:00+03:00`; `Date#toISOString()`
 *   writes this form. Convert a `datetime-local` input with
 *   `new Date(value).toISOString()` in the browser, which applies the user's own
 *   offset. A time without an offset, a bare date, a local format such as
 *   `12/17/2026 09:00` or a number is a 400: the server never guesses a time zone.
 * • **`slug` can be null** (title had nothing slug-worthy). Fall back to the id in
 *   URLs; never render the empty string.
 * • **`publishedAt` is null while DRAFT** — it is the publish timestamp, not
 *   visibility. A PUBLISHED announcement outside its window is still PUBLISHED;
 *   compute "visible now" from the window, not from the status alone.
 * • **Publishing can fail three distinct ways** — surface them differently:
 *   400 (window already ended), 404 (unknown id), 409 (archived).
 * • **Lists are paginated (`limit`/`offset`, `count` is the total)** and ordered
 *   newest first with a stable tiebreak — identical timestamps will not reshuffle
 *   between page loads.
 */

// ── Enums / constants ─────────────────────────────────────────────────────────

export enum AnnouncementStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export const ANNOUNCEMENTS_DEFAULT_LIMIT = 20;
export const ANNOUNCEMENTS_MAX_LIMIT = 100;

// ── DTOs ──────────────────────────────────────────────────────────────────────

export interface AnnouncementResponse {
  id: string;
  title: string;
  /** URL-safe slug derived from the title. Null when the title yields none. */
  slug: string | null;
  body: string;
  status: AnnouncementStatus;
  /** Inclusive start of the visibility window (ISO 8601). */
  startsAt: string;
  /** EXCLUSIVE end of the visibility window. Null = open-ended. */
  endsAt: string | null;
  /** Null while DRAFT. */
  publishedAt: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementListResponse {
  rows: AnnouncementResponse[];
  /** Total matching rows, not the page size. */
  count: number;
  limit: number;
  offset: number;
}

export interface CreateAnnouncementRequest {
  /** ≤150 chars. */
  title: string;
  body: string;
  /** RFC 3339 date-time with an offset, e.g. `2026-03-01T09:00:00Z` (`toISOString()`). */
  startsAt: string;
  /** Same form, strictly after startsAt. Omit for open-ended. */
  endsAt?: string;
}

export interface ListAnnouncementsQuery {
  limit?: number;
  offset?: number;
  /** Omit for DRAFT + PUBLISHED. ARCHIVED only when asked for. */
  status?: AnnouncementStatus;
}

// ── Error shape ───────────────────────────────────────────────────────────────

export interface AnnouncementApiErrorBody {
  statusCode: number;
  message?: string | string[];
  error?: string;
}

// ── UI helpers ────────────────────────────────────────────────────────────────

/** Gate create/publish/archive UI; reads can stay open for all authenticated roles. */
export function canManageAnnouncements(capabilities: readonly string[] | undefined): boolean {
  return capabilities?.includes('manage:announcements') ?? false;
}

/**
 * Visibility is the window, not the status: a PUBLISHED announcement outside its
 * window is not shown. Half-open — active at startsAt, expired at endsAt exactly.
 */
export function isAnnouncementVisible(announcement: AnnouncementResponse, now: Date): boolean {
  if (announcement.status !== AnnouncementStatus.PUBLISHED) {
    return false;
  }

  if (now.getTime() < new Date(announcement.startsAt).getTime()) {
    return false;
  }

  return announcement.endsAt === null || now.getTime() < new Date(announcement.endsAt).getTime();
}

// ── HTTP client contract ──────────────────────────────────────────────────────

export interface AnnouncementApiRequestOptions {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  body?: unknown;
}

export type AnnouncementApiRequestFn = <T>(options: AnnouncementApiRequestOptions) => Promise<T>;

// ── API client ────────────────────────────────────────────────────────────────

export class AnnouncementApiClient {
  constructor(
    private readonly request: AnnouncementApiRequestFn,
    private readonly basePath = '/v1/announcements',
  ) {}

  /**
   * GET /v1/announcements
   * Paginated, newest first. Default excludes ARCHIVED. Auth only — all roles.
   */
  list(query: ListAnnouncementsQuery = {}): Promise<AnnouncementListResponse> {
    const parameters = new URLSearchParams();
    if (query.limit !== undefined) parameters.set('limit', String(query.limit));
    if (query.offset !== undefined) parameters.set('offset', String(query.offset));
    if (query.status !== undefined) parameters.set('status', query.status);
    const search = parameters.toString();

    return this.request<AnnouncementListResponse>({
      method: 'GET',
      path: search ? `${this.basePath}?${search}` : this.basePath,
    });
  }

  /**
   * GET /v1/announcements/:id
   * 404 when unknown OR archived. Auth only — all roles.
   */
  get(id: string): Promise<AnnouncementResponse> {
    return this.request<AnnouncementResponse>({ method: 'GET', path: `${this.basePath}/${id}` });
  }

  /**
   * POST /v1/announcements
   * Creates a DRAFT. 400 on validation failure or endsAt not after startsAt.
   * Requires manage:announcements.
   */
  create(body: CreateAnnouncementRequest): Promise<AnnouncementResponse> {
    return this.request<AnnouncementResponse>({ method: 'POST', path: this.basePath, body });
  }

  /**
   * POST /v1/announcements/:id/publish
   * Idempotent — 200 with the unchanged announcement when already published.
   * 400 window ended · 404 unknown · 409 archived. Requires manage:announcements.
   */
  publish(id: string): Promise<AnnouncementResponse> {
    return this.request<AnnouncementResponse>({
      method: 'POST',
      path: `${this.basePath}/${id}/publish`,
    });
  }

  /**
   * DELETE /v1/announcements/:id
   * Soft delete, terminal. 204 (also when already archived). 404 unknown.
   * Requires manage:announcements.
   */
  async archive(id: string): Promise<void> {
    await this.request<void>({ method: 'DELETE', path: `${this.basePath}/${id}` });
  }
}

// ── fetch adapter (example) ───────────────────────────────────────────────────

export interface CreateAnnouncementApiClientOptions {
  baseUrl: string;
  headers?: Record<string, string>;
}

export function createAnnouncementApiClient(
  options: CreateAnnouncementApiClientOptions,
): AnnouncementApiClient {
  const { baseUrl, headers = {} } = options;

  const request: AnnouncementApiRequestFn = async <T>({
    method,
    path,
    body,
  }: AnnouncementApiRequestOptions): Promise<T> => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const err = payload as AnnouncementApiErrorBody;
      const raw = err?.message;
      const message = Array.isArray(raw) ? raw.join('; ') : (raw ?? response.statusText);
      throw new AnnouncementApiError(response.status, message, payload);
    }

    return payload as T;
  };

  return new AnnouncementApiClient(request);
}

export class AnnouncementApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body: unknown,
  ) {
    super(message);
    this.name = 'AnnouncementApiError';
  }
}

// ── Endpoint reference ────────────────────────────────────────────────────────
//
// | Method | Path                           | AuthZ                    | Body                       | Response                                  |
// |--------|--------------------------------|--------------------------|----------------------------|-------------------------------------------|
// | GET    | /v1/announcements              | Auth only (all roles)    | —                          | AnnouncementListResponse                  |
// | GET    | /v1/announcements/:id          | Auth only (all roles)    | —                          | AnnouncementResponse (404 unknown/archived) |
// | POST   | /v1/announcements              | manage:announcements     | CreateAnnouncementRequest  | AnnouncementResponse (400)                |
// | POST   | /v1/announcements/:id/publish  | manage:announcements     | —                          | AnnouncementResponse (400/404/409)        |
// | DELETE | /v1/announcements/:id          | manage:announcements     | —                          | 204 (404)                                 |
//
// GET / response example:
// {
//   "rows": [
//     {
//       "id": "0d9f7c1e-...",
//       "title": "Scheduled Maintenance Window",
//       "slug": "scheduled-maintenance-window",
//       "body": "The service will be briefly unavailable on Saturday.",
//       "status": "PUBLISHED",
//       "startsAt": "2026-03-01T00:00:00.000Z",
//       "endsAt": "2026-03-08T00:00:00.000Z",
//       "publishedAt": "2026-03-01T09:00:00.000Z",
//       "createdByUserId": "5f2b8a4c-...",
//       "createdAt": "2026-02-20T00:00:00.000Z",
//       "updatedAt": "2026-03-01T09:00:00.000Z"
//     }
//   ],
//   "count": 12,
//   "limit": 20,
//   "offset": 0
// }
