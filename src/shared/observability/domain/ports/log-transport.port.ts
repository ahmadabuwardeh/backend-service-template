import { LogEntry } from '../value-objects/log-entry.interface';

export const LOG_TRANSPORTS = Symbol('LOG_TRANSPORTS');

/**
 * One transport per destination (console, an APM vendor, a cloud logging sink, …).
 * The logger fans a `LogEntry` out to every registered transport; adding a
 * destination is a new adapter under `infrastructure/transports/`, never a change
 * to calling code.
 */
export interface LogTransport {
  send(entry: LogEntry): void;
}
