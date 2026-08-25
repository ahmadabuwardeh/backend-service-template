import { LogLevel } from './log-level.enum';

export interface LogEntry {
  level: LogLevel;
  message: string;
  context?: string;
  timestamp: Date;
  meta?: Record<string, unknown>;
  stack?: string;
}
