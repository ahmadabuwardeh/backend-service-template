/**
 * The application's logger. Its implementation is also Nest's application logger
 * (`app.useLogger()` in main.ts), so every Nest `Logger`, the framework's included,
 * calls it in Nest's argument order: `error` takes the stack, or `undefined`, before
 * the context, and its message may be whatever was thrown. An `Error` is logged by its
 * message, with its own stack unless one is passed.
 */
export interface AppLogger {
  log(message: string, context?: string, meta?: Record<string, unknown>): void;
  error(message: unknown, stack?: string, context?: string, meta?: Record<string, unknown>): void;
  warn(message: string, context?: string, meta?: Record<string, unknown>): void;
  debug(message: string, context?: string, meta?: Record<string, unknown>): void;
  verbose(message: string, context?: string, meta?: Record<string, unknown>): void;
}
