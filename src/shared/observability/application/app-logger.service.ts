import { inspect } from 'node:util';

import { Inject, Injectable, LoggerService } from '@nestjs/common';

import { AppLogger } from '../domain/ports/app-logger.port';
import { LOG_TRANSPORTS, LogTransport } from '../domain/ports/log-transport.port';
import { LogEntry } from '../domain/value-objects/log-entry.interface';
import { LogLevel } from '../domain/value-objects/log-level.enum';
import { currentRequestId } from '../../request-context/request-context.util';

// The frames of a stack trace follow its first line, indented: "\n    at fn (file:1:2)".
const STACK_FRAMES = /\n\s+at /;

@Injectable()
export class AppLoggerService implements AppLogger, LoggerService {
  constructor(@Inject(LOG_TRANSPORTS) private readonly transports: LogTransport[]) {}

  log(message: unknown, ...params: unknown[]): void {
    this.emit(LogLevel.LOG, message, params);
  }

  error(message: unknown, ...params: unknown[]): void {
    this.emit(LogLevel.ERROR, message, params);
  }

  warn(message: unknown, ...params: unknown[]): void {
    this.emit(LogLevel.WARN, message, params);
  }

  debug(message: unknown, ...params: unknown[]): void {
    this.emit(LogLevel.DEBUG, message, params);
  }

  verbose(message: unknown, ...params: unknown[]): void {
    this.emit(LogLevel.VERBOSE, message, params);
  }

  fatal(message: unknown, ...params: unknown[]): void {
    this.emit(LogLevel.FATAL, message, params);
  }

  private emit(level: LogLevel, message: unknown, params: unknown[]): void {
    const entry: LogEntry = {
      level,
      timestamp: new Date(),
      ...readArguments(message, params),
      requestId: currentRequestId(),
    };

    for (const transport of this.transports) {
      try {
        transport.send(entry);
      } catch {
        // never let a transport failure crash the app
      }
    }
  }
}

// A Nest Logger passes its context last, after any extra arguments, so the arguments
// after the message are read by type rather than position, by the rules on AppLogger.
function readArguments(message: unknown, params: unknown[]): Omit<LogEntry, 'level' | 'timestamp'> {
  let context: string | undefined;
  let contextAt = -1;
  for (const [index, param] of params.entries()) {
    if (isContext(param)) {
      context = param;
      contextAt = index;
    }
  }

  const text = [asText(message)];
  let meta: Record<string, unknown> | undefined;
  for (const [index, param] of params.entries()) {
    if (index === contextAt || param === undefined || isStackTrace(param)) {
      continue;
    }
    if (isPlainObject(param)) {
      meta = { ...meta, ...param };
    } else {
      text.push(asText(param));
    }
  }

  const error = [message, ...params].find((value): value is Error => value instanceof Error);
  return {
    message: text.join(' '),
    context,
    meta,
    stack: params.find(isStackTrace) ?? error?.stack,
  };
}

function isStackTrace(value: unknown): value is string {
  return typeof value === 'string' && STACK_FRAMES.test(value);
}

function isContext(value: unknown): value is string {
  return typeof value === 'string' && !STACK_FRAMES.test(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function asText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  return value instanceof Error ? value.message : inspect(value);
}
