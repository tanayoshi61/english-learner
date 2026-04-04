export function detectLanguage(text: string): 'ja' | 'en' {
  const japaneseChars = text.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g);
  const japaneseRatio = (japaneseChars?.length ?? 0) / text.length;
  return japaneseRatio > 0.1 ? 'ja' : 'en';
}
