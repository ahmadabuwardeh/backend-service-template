# Example Context — Notification Gateway ACL

> **Template note:** the gateway described here is illustrative — a stand-in for
> whatever real system your service must tell about domain events (a message bus, a
> comms hub, a webhook fan-out). The *shape* of this file is the point: contract,
> translation, failure policy, env vars, open questions.

## Purpose

Outbound. Tells the external notification gateway that an announcement has been
published, so subscribed channels can fan the message out. This BC never reads from
the gateway and holds no delivery state — fan-out, retries and channel management are
entirely the gateway's business.

## Port Interface

```typescript
// domain/ports/notification-gateway.port.ts
export interface AnnouncementPublishedNotice {
  announcementId: AnnouncementId;
  title: string;
  publishedAt: Date;
}

export interface NotificationGatewayPort {
  // Resolves once the gateway accepts the notice. Transport failures are logged
  // and swallowed INSIDE the adapter — best-effort by contract.
  notifyPublished(notice: AnnouncementPublishedNotice): Promise<void>;
}
```

## Endpoint Mapping

| Our operation | External endpoint | Method |
| --- | --- | --- |
| `notifyPublished` | `/v1/notifications` | POST |

## Request/Response Translation

Domain notice → gateway wire shape, built in the adapter and nowhere else:

| Domain field | Wire field | Note |
| --- | --- | --- |
| — | `type` | Constant `ANNOUNCEMENT_PUBLISHED` |
| `announcementId` | `reference_id` | |
| `title` | `title` | |
| `publishedAt` | `occurred_at` | ISO 8601 UTC |

The gateway's response body is ignored — only the status code matters, and even a
non-2xx is logged rather than propagated.

## Idempotency

`reference_id` carries the announcement id, so the gateway can deduplicate if it
chooses. On our side, publish itself is idempotent (an already-published announcement
is not re-notified), which bounds duplicates to genuine transport retries.

## Error Handling

**Best-effort, stated as the port's contract:** network errors and non-2xx responses
are logged at error level and swallowed. Publishing an announcement must never fail or
roll back because the notification system is down. There is no retry loop and no
outbox in this reference — a lost notice is a lost notice, and the error log is the
only signal. A real project that cannot accept that trade should add an outbox and
say so here.

**Misconfiguration throws at module init:** both env vars are read in the adapter's
constructor via `requireEnv`, so a misconfigured environment fails on deploy, not at
the first publish.

## Env Vars

| Variable | Purpose |
| --- | --- |
| `EXAMPLE_NOTIFICATIONS_ENABLED` | Kill switch. On only when exactly `true`; anything else binds the stub |
| `NOTIFICATION_GATEWAY_BASE_URL` | Gateway origin. Required at module init when the switch is on |
| `NOTIFICATION_GATEWAY_API_KEY` | `x-api-key` credential. Required at module init when the switch is on |

## Open Questions

1. [OPEN · adopting team] Illustrative contract — replace endpoint, auth scheme and
   wire shape with your real gateway's, and record who owns that contract.
