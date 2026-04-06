import { NextResponse } from 'next/server';
import { generateWithRetry } from '@/lib/claude';
import { getRandomPhrases, getExpressions, getPhrasesCount } from '@/lib/db';

export async function POST() {
  try {
    const count = getPhrasesCount();
    if (count === 0) {
      return NextResponse.json({ error: 'No phrases saved yet' }, { status: 400 });
    }

    const phrases = getRandomPhrases(10);

    const phraseList = phrases.map((p) => {
      const translations = (p.translations ?? []).map((t) => t.english).join(' / ');
      return `- ${p.japanese} → ${translations}`;
    });

    // Sample up to 15 expressions
    const expressions = getExpressions(15);
    const expressionSection = expressions.length > 0
      ? `\n## Expressions to weave in (pick what fits naturally)
${expressions.map((e) => `- [${e.category}] "${e.english}"`).join('\n')}`
      : '';

    const responseText = await generateWithRetry(`Generate 3 oral practice sentences using the phrases below.

## Rules
- Pick 3 different domains (science, business, tech, law, philosophy, etc.)
- Each passage: ONE sentence, 60-80 words, natural spoken English
- Use contractions, hedging, discourse markers — sound native
- Distribute phrases across passages naturally
- CRITICAL: "sentence", "domain", and "tips" MUST be 100% English. No Japanese characters allowed in these fields.
- "translation" is a Japanese translation of the sentence.
- "phrases_used" lists the original Japanese phrases that were incorporated.
${expressionSection}

## JSON output
{"passages":[{"domain":"...","sentence":"English only sentence here","translation":"日本語訳","phrases_used":["日本語フレーズ"],"tips":"English pronunciation tips"}],"unused_phrases":["..."]}

## Phrases
${phraseList.join('\n')}`);

    let jsonText = responseText.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
    }

    const parsed = JSON.parse(jsonText);
    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Practice generation error:', error);
    return NextResponse.json({ error: 'Failed to generate practice dialogue' }, { status: 500 });
  }
}
