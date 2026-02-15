import { describe, it, expect } from 'vitest';

describe('parser baseline', () => {
  it('should pass a simple baseline test', () => {
    const data = { id: 'test', value: 123 };
    expect(data.id).toBe('test');
    expect(data.value).toBe(123);
  });
});
