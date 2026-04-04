import { NextRequest, NextResponse } from 'next/server';
import { generateWithRetry } from '@/lib/claude';
import { createTrainingResult } from '@/lib/db';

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

    if (targetSentence.length > 5000 || userTypedText.length > 5000) {
      return NextResponse.json({ error: 'Input too large' }, { status: 413 });
    }

    const responseText = await generateWithRetry(`You are an encouraging English listening coach evaluating a Japanese speaker's DICTATION performance. The user listened to a sentence read aloud (via TTS) and typed what they heard.

## Target sentence (what was spoken):
<user_input>
${targetSentence}
</user_input>

## User's typed text (what they wrote):
<user_input>
${userTypedText}
</user_input>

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
}`);


    let jsonText = responseText.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
    }

    const result = JSON.parse(jsonText);

    const clamp = (v: number) => Math.max(0, Math.min(9, Number(v) || 0));
    result.listening_comprehension = clamp(result.listening_comprehension);
    result.vocabulary_recognition = clamp(result.vocabulary_recognition);
    result.grammar_accuracy = clamp(result.grammar_accuracy);
    result.overall_score = clamp(result.overall_score);
    result.accuracy_score = Math.max(0, Math.min(100, Number(result.accuracy_score) || 0));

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
