import { describe, expect, it } from 'vitest';
import { parseTheme, resolveTheme } from '../theme';

describe('tema', () => {
  it('följer systemet vid standardval och ogiltiga sparade värden', () => {
    expect(parseTheme(null)).toBe('system');
    expect(parseTheme('okänt')).toBe('system');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('behåller ett uttryckligt val när systemet växlar', () => {
    expect(resolveTheme(parseTheme('light'), true)).toBe('light');
    expect(resolveTheme(parseTheme('dark'), false)).toBe('dark');
  });
});
