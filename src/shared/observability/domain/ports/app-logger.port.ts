/**
 * The application's logger. Its implementation is also Nest's application logger
 * (`app.useLogger()` in main.ts), so every Nest `Logger`, the framework's included,
 * calls it too, with the context last and any extra arguments before it. The arguments
 * after the message are therefore read by type, not position: a string with stack
 * frames is the stack, the last other string is the context, plain objects are merged
 * into `meta`, and anything else is appended to the message. An `Error` message is
 * logged by its message, with its own stack unless one is passed; any other message
 * that is not a string is written as text. The signatures below are the shapes to use
 * when calling it directly.
 */
export interface AppLogger {
  log(message: string, context?: string, meta?: Record<string, unknown>): void;
  error(message: unknown, stack?: string, context?: string, meta?: Record<string, unknown>): void;
  warn(message: string, context?: string, meta?: Record<string, unknown>): void;
  debug(message: string, context?: string, meta?: Record<string, unknown>): void;
  verbose(message: string, context?: string, meta?: Record<string, unknown>): void;
  fatal(message: unknown, context?: string, meta?: Record<string, unknown>): void;
}
