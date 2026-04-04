import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { getPhrases, getExpressions } from '@/lib/db';

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_AI_API_KEY! });

export async function POST() {
  try {
    const allPhrases = getPhrases();
    if (allPhrases.length === 0) {
      return NextResponse.json({ error: 'No phrases saved yet' }, { status: 400 });
    }

    // Sample up to 10 phrases randomly to keep prompt compact
    const shuffled = allPhrases.sort(() => Math.random() - 0.5);
    const phrases = shuffled.slice(0, 10);

    const phraseList = phrases.map((p) => {
      const translations = (p.translations ?? []).map((t) => t.english).join(' / ');
      return `- ${p.japanese} → ${translations}`;
    });

    // Sample up to 15 expressions, keep only essential fields
    const expressions = getExpressions(15);
    const expressionSection = expressions.length > 0
      ? `\n## Expressions to weave in (pick what fits naturally)
${expressions.map((e) => `- [${e.category}] "${e.english}"`).join('\n')}`
      : '';

    const prompt = `Generate 3 oral practice sentences using the phrases below.

## Rules
- Pick 3 different domains (science, business, tech, law, philosophy, etc.)
- Each passage: ONE sentence, 60-80 words, natural spoken English
- Use contractions, hedging, discourse markers — sound native
- Distribute phrases across passages naturally
- "sentence" and "tips" in English only. "translation" and "phrases_used" in Japanese.
${expressionSection}

## JSON output
{"passages":[{"domain":"...","sentence":"...","translation":"Japanese translation","phrases_used":["日本語"],"tips":"pronunciation tips"}],"unused_phrases":["..."]}

## Phrases
${phraseList.join('\n')}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        maxOutputTokens: 8192,
      },
    });

    const jsonText = response.text?.trim();
    if (!jsonText) throw new Error('Empty response from Gemini');

    const parsed = JSON.parse(jsonText);
    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Practice generation error:', error);
    return NextResponse.json({ error: 'Failed to generate practice dialogue' }, { status: 500 });
  }
}
