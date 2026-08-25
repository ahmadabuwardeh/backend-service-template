import { isFeatureEnabled, requireEnv } from './env.util';

describe('env.util', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('isFeatureEnabled should return true when the variable is exactly "true"', () => {
    // Arrange
    process.env.SOME_FLAG = 'true';

    // Act & Assert
    expect(isFeatureEnabled('SOME_FLAG')).toBe(true);
  });

  it('isFeatureEnabled should return false when the variable is any other truthy-looking value', () => {
    // Arrange & Act & Assert — an ambiguous opt-in reads as off
    for (const value of ['1', 'yes', 'TRUE', 'True', 'on']) {
      process.env.SOME_FLAG = value;
      expect(isFeatureEnabled('SOME_FLAG')).toBe(false);
    }
  });

  it('isFeatureEnabled should return false when the variable is unset', () => {
    // Arrange
    delete process.env.SOME_FLAG;

    // Act & Assert
    expect(isFeatureEnabled('SOME_FLAG')).toBe(false);
  });

  it('requireEnv should return the value when the variable is set', () => {
    // Arrange
    process.env.SOME_URL = 'https://gateway.example.test';

    // Act & Assert
    expect(requireEnv('SOME_URL')).toBe('https://gateway.example.test');
  });

  it('requireEnv should throw when the variable is unset', () => {
    // Arrange
    delete process.env.SOME_URL;

    // Act & Assert
    expect(() => requireEnv('SOME_URL')).toThrow(/SOME_URL is required/);
  });

  it('requireEnv should throw when the variable is blank', () => {
    // Arrange
    process.env.SOME_URL = '   ';

    // Act & Assert
    expect(() => requireEnv('SOME_URL')).toThrow(/SOME_URL is required/);
  });
});
