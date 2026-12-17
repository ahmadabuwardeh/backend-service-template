import { randomUUID } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';

import { runWithRequestId } from './request-context.util';

export const REQUEST_ID_HEADER = 'x-request-id';

// An incoming ID is written into log lines and echoed in a response header, so only a
// token of letters, digits and . _ : + / = - (at most 128) is trusted as given: enough
// for UUIDs, ULIDs, hex trace IDs and base64. Anything else is replaced, never cleaned up.
const USABLE_REQUEST_ID = /^[A-Za-z0-9_.:+/=-]{1,128}$/;

/**
 * Gives every request an ID (the caller's own x-request-id when it is usable, otherwise a
 * fresh UUID), returns it in the response's x-request-id header, and runs the rest of the
 * request inside its context, where currentRequestId() reads it.
 */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const requestId =
    typeof incoming === 'string' && USABLE_REQUEST_ID.test(incoming) ? incoming : randomUUID();

  res.setHeader(REQUEST_ID_HEADER, requestId);
  runWithRequestId(requestId, () => next());
}
