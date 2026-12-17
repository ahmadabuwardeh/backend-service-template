import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

import { REQUEST_ID_HEADER } from '../request-context/request-id.middleware';

/**
 * Allows localhost during development and, when `BASE_DOMAIN` is set, the base domain
 * and any of its subdomains over HTTPS. Everything else is refused.
 */
export function getCorsConfig(): CorsOptions {
  const baseDomain = process.env.BASE_DOMAIN;

  return {
    credentials: true,
    // Browser code on another origin can read only the response headers listed here.
    exposedHeaders: [REQUEST_ID_HEADER],
    origin: (origin, callback) => {
      // Same-origin / non-browser callers (curl, server-to-server) send no Origin header.
      if (!origin) {
        return callback(null, true);
      }

      let hostname: string;
      let protocol: string;
      try {
        const url = new URL(origin);
        hostname = url.hostname;
        protocol = url.protocol;
      } catch {
        return callback(new Error(`Origin ${origin} is not allowed`), false);
      }

      if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return callback(null, true);
      }

      if (
        baseDomain &&
        protocol === 'https:' &&
        (hostname === baseDomain || hostname.endsWith(`.${baseDomain}`))
      ) {
        return callback(null, true);
      }

      return callback(new Error(`Origin ${origin} is not allowed`), false);
    },
  };
}
