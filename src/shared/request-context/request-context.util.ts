import { AsyncLocalStorage } from 'node:async_hooks';

interface RequestContext {
  requestId: string;
}

/**
 * The context of the request being handled, kept across every await the request makes:
 * requestIdMiddleware starts it, and code running on the request's behalf reads it.
 * Outside a request (bootstrap, a scheduled job) there is none.
 */
const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestId<T>(requestId: string, callback: () => T): T {
  return storage.run({ requestId }, callback);
}

export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
