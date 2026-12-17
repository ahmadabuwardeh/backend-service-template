import type { CustomOrigin } from '@nestjs/common/interfaces/external/cors-options.interface';

import { getCorsConfig } from './cors.config';

type OriginCallback = Parameters<CustomOrigin>[1];

const ALLOWED = [[null, true]];
const refused = (origin: string): unknown[][] => [
  [new Error(`Origin ${origin} is not allowed`), false],
];

/**
 * Runs the origin check the way the cors middleware does and returns the arguments of
 * every callback call: exactly one is expected, so a fall-through shows up as a second.
 */
const checkOrigin = (requestOrigin: string | undefined): unknown[][] => {
  const { origin } = getCorsConfig();
  if (typeof origin !== 'function') {
    throw new Error('getCorsConfig should supply an origin function');
  }

  const callback = jest.fn<void, Parameters<OriginCallback>>();
  origin(requestOrigin, callback);
  return callback.mock.calls;
};

describe('getCorsConfig', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.BASE_DOMAIN;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('getCorsConfig should enable credentials', () => {
    // Act & Assert
    expect(getCorsConfig().credentials).toBe(true);
  });

  it('getCorsConfig should expose the x-request-id header when called', () => {
    // Act & Assert — without it, browser code on another origin cannot read the header
    expect(getCorsConfig().exposedHeaders).toEqual(['x-request-id']);
  });

  it('getCorsConfig should allow a request when it has no Origin header', () => {
    // Act & Assert
    expect(checkOrigin(undefined)).toEqual(ALLOWED);
  });

  it('getCorsConfig should allow localhost on any port or protocol when BASE_DOMAIN is unset', () => {
    // Act & Assert
    for (const origin of ['http://localhost:3000', 'https://localhost', 'http://127.0.0.1:5173']) {
      expect(checkOrigin(origin)).toEqual(ALLOWED);
    }
  });

  it('getCorsConfig should still allow localhost when BASE_DOMAIN is set', () => {
    // Arrange
    process.env.BASE_DOMAIN = 'example.com';

    // Act & Assert
    expect(checkOrigin('http://localhost:3000')).toEqual(ALLOWED);
  });

  it('getCorsConfig should refuse an origin when it is not a parseable URL', () => {
    // Act & Assert — browsers send the literal "null" from sandboxed iframes and file:// pages
    expect(checkOrigin('null')).toEqual(refused('null'));
  });

  it('getCorsConfig should allow the base domain and its subdomains when the origin is HTTPS', () => {
    // Arrange
    process.env.BASE_DOMAIN = 'example.com';

    // Act & Assert
    for (const origin of [
      'https://example.com',
      'https://app.example.com',
      'https://eu.app.example.com',
    ]) {
      expect(checkOrigin(origin)).toEqual(ALLOWED);
    }
  });

  it('getCorsConfig should refuse the base domain and its subdomains when the origin is plain HTTP', () => {
    // Arrange
    process.env.BASE_DOMAIN = 'example.com';

    // Act & Assert
    for (const origin of ['http://example.com', 'http://app.example.com']) {
      expect(checkOrigin(origin)).toEqual(refused(origin));
    }
  });

  it('getCorsConfig should refuse a domain when it only resembles the base domain', () => {
    // Arrange
    process.env.BASE_DOMAIN = 'example.com';

    // Act & Assert — a subdomain match needs the dot, and the base domain must end the host
    for (const origin of [
      'https://notexample.com',
      'https://example.com.evil.test',
      'https://evil.test',
    ]) {
      expect(checkOrigin(origin)).toEqual(refused(origin));
    }
  });

  it('getCorsConfig should refuse every non-local origin when BASE_DOMAIN is unset', () => {
    // Act & Assert — an unset value must not turn into the literal domain "undefined"
    for (const origin of ['https://app.example.com', 'https://app.undefined']) {
      expect(checkOrigin(origin)).toEqual(refused(origin));
    }
  });

  it('getCorsConfig should refuse every non-local origin when BASE_DOMAIN is blank', () => {
    // Arrange
    process.env.BASE_DOMAIN = '';

    // Act & Assert — an empty value must not match every host that ends in a dot
    for (const origin of ['https://app.example.com', 'https://app.example.com.']) {
      expect(checkOrigin(origin)).toEqual(refused(origin));
    }
  });
});
