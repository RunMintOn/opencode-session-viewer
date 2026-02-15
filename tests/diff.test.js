import { describe, it, expect } from 'vitest';
import { computeDiff } from '../src/client/utils/diff.js';

describe('computeDiff', () => {
  it('should handle identical strings', () => {
    const text = 'line 1\nline 2';
    const result = computeDiff(text, text);
    expect(result).toEqual([
      { type: 'same', content: 'line 1' },
      { type: 'same', content: 'line 2' }
    ]);
  });

  it('should handle additions', () => {
    const text1 = 'line 1';
    const text2 = 'line 1\nline 2';
    const result = computeDiff(text1, text2);
    expect(result).toEqual([
      { type: 'same', content: 'line 1' },
      { type: 'added', content: 'line 2' }
    ]);
  });

  it('should handle removals', () => {
    const text1 = 'line 1\nline 2';
    const text2 = 'line 1';
    const result = computeDiff(text1, text2);
    expect(result).toEqual([
      { type: 'same', content: 'line 1' },
      { type: 'removed', content: 'line 2' }
    ]);
  });

  it('should handle complex changes', () => {
    const text1 = 'A\nB\nC';
    const text2 = 'A\nX\nC\nD';
    const result = computeDiff(text1, text2);
    expect(result).toEqual([
      { type: 'same', content: 'A' },
      { type: 'removed', content: 'B' },
      { type: 'added', content: 'X' },
      { type: 'same', content: 'C' },
      { type: 'added', content: 'D' }
    ]);
  });

  it('should handle empty strings', () => {
    expect(computeDiff('', '')).toEqual([]);
    expect(computeDiff('A', '')).toEqual([{ type: 'removed', content: 'A' }]);
    expect(computeDiff('', 'B')).toEqual([{ type: 'added', content: 'B' }]);
  });

  it('should handle null/undefined', () => {
    expect(computeDiff(null, undefined)).toEqual([]);
  });
});
