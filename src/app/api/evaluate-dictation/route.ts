import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { createTrainingResult } from '@/lib/db';

const client = new Anthropic();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { targetSentence, userTypedText } = body as {
      targetSentence: string;
      userTypedText: string;
    };

    if (!targetSentence || !userTypedText) {
      return NextResponse.json({ error: 'targetSentence and userTypedText are required' }, { status: 400 });
    }

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      messages: [
        {
          role: 'user',
          content: `You are an encouraging English listening coach evaluating a Japanese speaker's DICTATION performance. The user listened to a sentence read aloud (via TTS) and typed what they heard.

## Target sentence (what was spoken):
"${targetSentence}"

## User's typed text (what they wrote):
"${userTypedText}"

## Evaluation criteria (0-9 scale, 0.5 increments)

1. **listening_comprehension**: How well did the user understand the overall meaning and structure?
2. **vocabulary_recognition**: Were content words (nouns, verbs, adjectives) captured correctly?
3. **grammar_accuracy**: Were grammatical structures (tense, articles, prepositions) maintained?
4. **overall_score**: Weighted average emphasizing listening comprehension.

Also calculate **accuracy_score** (0-100): percentage of words correctly captured.

## Analysis
Identify specific mishearing patterns — words the user wrote incorrectly and why they might have been confused.

Return ONLY a valid JSON object (no markdown):
{
  "accuracy_score": 0-100,
  "listening_comprehension": 0.0-9.0,
  "vocabulary_recognition": 0.0-9.0,
  "grammar_accuracy": 0.0-9.0,
  "overall_score": 0.0-9.0,
  "mishearing_patterns": [
    { "heard": "what user wrote", "actual": "correct word", "explanation": "日本語で簡潔に理由を説明" }
  ],
  "feedback": "2-3 sentences in Japanese. Be encouraging. Highlight what was done well FIRST.",
  "improvements": "1-2 sentence summary in Japanese of what to focus on next."
}`,
        },
      ],
    });

    const content = response.content[0];
    if (content.type !== 'text') throw new Error('Unexpected response type');

    let jsonText = content.text.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
    }

    const result = JSON.parse(jsonText);

    createTrainingResult(
      'dictation',
      targetSentence,
      userTypedText,
      result.accuracy_score,
      result.overall_score,
      JSON.stringify({
        listening_comprehension: result.listening_comprehension,
        vocabulary_recognition: result.vocabulary_recognition,
        grammar_accuracy: result.grammar_accuracy,
      }),
      result.feedback,
      result.improvements
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('Evaluate dictation error:', error);
    return NextResponse.json({ error: 'Failed to evaluate dictation' }, { status: 500 });
  }
}
