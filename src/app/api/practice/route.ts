import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getPhrases, getExpressions } from '@/lib/db';

const client = new Anthropic();

export async function POST() {
  try {
    const phrases = getPhrases();
    if (phrases.length === 0) {
      return NextResponse.json({ error: 'No phrases saved yet' }, { status: 400 });
    }

    const phraseList = phrases.map((p) => {
      const translations = (p.translations ?? []).map((t) => t.english).join(' / ');
      return `- ${p.japanese} → ${translations}`;
    });

    // Fetch expression bank for vocabulary enrichment
    const expressions = getExpressions(100);
    const expressionSection = expressions.length > 0
      ? `\n## Expression & vocabulary palette
Use the following expressions, collocations, and vocabulary naturally in the generated sentences to increase variety and naturalness. You do NOT need to use all of them — pick the ones that fit each domain naturally. Prefer expressions with higher frequency (used more often in imports).

${expressions.map((e) => `- [${e.category}] "${e.english}" (freq: ${e.frequency}) — ${e.context_note}`).join('\n')}`
      : '';

    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: `You are a native English speaker and subject-matter expert. Generate 3 oral practice passages using the phrases below.

## Domain selection
Pick 3 DIFFERENT domains from the following list. Vary them each time:
- Natural sciences (physics, biology, chemistry, astronomy, ecology)
- Social sciences (economics, psychology, sociology, political science)
- Literature & literary criticism
- Art, music, film, and cultural commentary
- Software engineering & technology (architecture reviews, incident postmortems, product strategy)
- Business strategy, M&A, venture capital, market analysis
- Medicine & public health
- Law & policy debate
- Philosophy & ethics
- Urban planning & sustainability

## Requirements
- Each passage is a SINGLE SENTENCE that takes approximately 30 seconds to read aloud at natural speaking pace (roughly 60-80 words).
- Write as a NATIVE ENGLISH SPEAKER would actually speak — use natural contractions, hedging, discourse markers, and idiomatic phrasing. Avoid textbook-sounding English.
- Each sentence should have genuine intellectual depth: real terminology, nuanced content, and the kind of language an expert would use.
- Distribute the provided phrases across the 3 passages. Each phrase's English equivalent should appear naturally — never shoehorn them in.
- The sentences should be complex but speakable: use subordinate clauses, parenthetical asides, or list structures that flow naturally when read aloud.
- IMPORTANT: The "sentence" and "tips" fields MUST be written entirely in English. Do NOT include any Japanese characters in these fields. Only the "translation" and "phrases_used" fields should contain Japanese.
${expressionSection}

## Output format
Return ONLY a valid JSON object (no markdown, no extra text):
{
  "passages": [
    {
      "domain": "The chosen domain",
      "sentence": "The single sentence to read aloud (~60-80 words)",
      "translation": "Natural Japanese translation of the sentence",
      "phrases_used": ["phrase1 in Japanese", "phrase2 in Japanese"],
      "tips": "Pronunciation, intonation, stress, and delivery tips specific to this sentence"
    }
  ],
  "unused_phrases": ["any phrases that could not be naturally incorporated"]
}

## Phrases to incorporate
${phraseList.join('\n')}`,
        },
      ],
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      throw new Error('Unexpected response type');
    }

    let jsonText = content.text.trim();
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
