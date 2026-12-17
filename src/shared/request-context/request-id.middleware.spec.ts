import type { IncomingHttpHeaders } from 'node:http';

import type { Request, Response } from 'express';

import { currentRequestId } from './request-context.util';
import { REQUEST_ID_HEADER, requestIdMiddleware } from './request-id.middleware';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

interface Outcome {
  /** The response headers the middleware set, as [name, value] pairs. */
  headersSet: [string, string][];
  /** The request ID the rest of the chain saw, once per call of next. */
  seenByNext: (string | undefined)[];
}

/** Runs the middleware once, on a request carrying the given x-request-id value, if any. */
const handle = (incoming?: string | string[]): Outcome => {
  const headers: IncomingHttpHeaders =
    incoming === undefined ? {} : { [REQUEST_ID_HEADER]: incoming };
  const setHeader = jest.fn<unknown, [string, string]>();
  const seenByNext: (string | undefined)[] = [];

  requestIdMiddleware({ headers } as Request, { setHeader } as unknown as Response, () => {
    seenByNext.push(currentRequestId());
  });

  return { headersSet: setHeader.mock.calls, seenByNext };
};

describe('requestIdMiddleware', () => {
  it('requestIdMiddleware should keep the incoming ID when it is a usable token', () => {
    // Act
    const { headersSet, seenByNext } = handle('trace-0001');

    // Assert
    expect(headersSet).toEqual([[REQUEST_ID_HEADER, 'trace-0001']]);
    expect(seenByNext).toEqual(['trace-0001']);
  });

  it.each([
    ['a UUID', '3f2504e0-4f89-41d3-9a0c-0305e82c3301'],
    ['a ULID', '01ARZ3NDEKTSV4RRFFQ69G5FAV'],
    ['a hex trace ID', '4bf92f3577b34da6a3ce929d0e0e4736'],
    ['a base64 token', 'dGhlIHJlcXVlc3QgaWQ+/w=='],
    ['a token with dots, colons and underscores', 'svc_a.trace:42'],
    ['exactly 128 characters long', 'a'.repeat(128)],
  ])('requestIdMiddleware should keep the incoming ID when it is %s', (_kind, incoming) => {
    // Act & Assert
    expect(handle(incoming).headersSet).toEqual([[REQUEST_ID_HEADER, incoming]]);
  });

  it('requestIdMiddleware should generate a UUID when the request carries no ID', () => {
    // Act
    const { headersSet, seenByNext } = handle();

    // Assert
    expect(headersSet).toEqual([[REQUEST_ID_HEADER, expect.stringMatching(UUID_V4)]]);
    expect(seenByNext).toEqual([headersSet[0][1]]);
  });

  it.each([
    ['empty', ''],
    ['longer than 128 characters', 'a'.repeat(129)],
    ['a line break in it', 'trace-0001\r\nx-injected: yes'],
    ['a space in it', 'trace 0001'],
    ['a quote in it', 'trace"0001'],
    ['a character outside ASCII', 'trace-ü'],
    ['two values joined, as Node joins a repeated header', 'trace-0001, trace-0002'],
  ])('requestIdMiddleware should generate a UUID when the incoming ID is %s', (_kind, incoming) => {
    // Act
    const { headersSet, seenByNext } = handle(incoming);

    // Assert
    expect(headersSet).toEqual([[REQUEST_ID_HEADER, expect.stringMatching(UUID_V4)]]);
    expect(seenByNext).toEqual([headersSet[0][1]]);
  });

  it('requestIdMiddleware should generate a UUID when the header arrives as a list', () => {
    // Act & Assert
    expect(handle(['trace-0001', 'trace-0002']).headersSet).toEqual([
      [REQUEST_ID_HEADER, expect.stringMatching(UUID_V4)],
    ]);
  });

  it('requestIdMiddleware should generate a different ID for each request that carries none', () => {
    // Act
    const [[, first]] = handle().headersSet;
    const [[, second]] = handle().headersSet;

    // Assert
    expect(first).not.toBe(second);
  });
});
