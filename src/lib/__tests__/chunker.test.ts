import { describe, it, expect } from 'vitest';
import { chunkText } from '../chunker';

describe('chunkText', () => {
  it('returns single chunk for short text', () => {
    const result = chunkText('Hello world', 100);
    expect(result).toEqual(['Hello world']);
  });

  it('splits on paragraph boundaries', () => {
    const text = 'Paragraph one.\n\nParagraph two.\n\nParagraph three.';
    const result = chunkText(text, 30);
    expect(result.length).toBeGreaterThan(1);
    expect(result.every((c) => c.length <= 30 || !c.includes('\n\n'))).toBe(true);
  });

  it('returns empty array properties', () => {
    const result = chunkText('', 100);
    expect(result).toEqual(['']);
  });

  it('handles text with no paragraph breaks', () => {
    const text = 'A'.repeat(200);
    const result = chunkText(text, 100);
    // Single paragraph exceeding maxChars stays as one chunk
    expect(result.length).toBe(1);
  });

  it('preserves all content across chunks', () => {
    const paragraphs = Array.from({ length: 10 }, (_, i) => `Paragraph ${i + 1} with some content.`);
    const text = paragraphs.join('\n\n');
    const result = chunkText(text, 80);
    const rejoined = result.join('\n\n');
    for (const p of paragraphs) {
      expect(rejoined).toContain(p);
    }
  });
});
