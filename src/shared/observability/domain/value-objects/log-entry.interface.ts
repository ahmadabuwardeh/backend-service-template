import { LogLevel } from './log-level.enum';

export interface LogEntry {
  level: LogLevel;
  message: string;
  context?: string;
  /** The ID of the request being handled when the entry was written; unset outside one. */
  requestId?: string;
  timestamp: Date;
  meta?: Record<string, unknown>;
  stack?: string;
}
