import { describe, it, expect } from 'vitest';
import { detectLanguage } from '../language';

describe('detectLanguage', () => {
  it('detects English text', () => {
    expect(detectLanguage('Hello world, this is a test.')).toBe('en');
  });

  it('detects Japanese text', () => {
    expect(detectLanguage('これはテストです。日本語のテキストです。')).toBe('ja');
  });

  it('detects mixed text with majority Japanese', () => {
    expect(detectLanguage('これはtestです。日本語がmainです。')).toBe('ja');
  });

  it('detects pure ASCII as English', () => {
    expect(detectLanguage('The quick brown fox jumps over the lazy dog')).toBe('en');
  });
});
