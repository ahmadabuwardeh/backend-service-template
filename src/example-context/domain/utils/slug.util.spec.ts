import { toSlug } from './slug.util';

describe('toSlug', () => {
  it('toSlug should lowercase and hyphenate when the title is plain words', () => {
    // Act & Assert
    expect(toSlug('Scheduled Maintenance Window')).toBe('scheduled-maintenance-window');
  });

  it('toSlug should collapse runs of punctuation and whitespace into one hyphen', () => {
    // Act & Assert
    expect(toSlug('Big   news!!  (really)')).toBe('big-news-really');
  });

  it('toSlug should strip leading and trailing separators', () => {
    // Act & Assert
    expect(toSlug('  --Hello world--  ')).toBe('hello-world');
  });

  it('toSlug should keep digits when the title contains them', () => {
    // Act & Assert
    expect(toSlug('Release 2.4.1')).toBe('release-2-4-1');
  });

  it('[ANN-02] toSlug should return null when the title has no slug-worthy characters', () => {
    // Act & Assert — null, never an empty string: empty would build broken URLs
    expect(toSlug('!!! *** !!!')).toBeNull();
    expect(toSlug('   ')).toBeNull();
    expect(toSlug('')).toBeNull();
  });
});
