import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { createEvaluation, getEvaluations, getEvaluationStats } from '@/lib/db';

const client = new Anthropic();

export async function GET() {
  try {
    const evaluations = getEvaluations();
    const stats = getEvaluationStats();
    return NextResponse.json({ evaluations, stats });
  } catch (error) {
    console.error('GET evaluations error:', error);
    return NextResponse.json({ error: 'Failed to fetch evaluations' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { targetSentence, userTranscript } = body as {
      targetSentence: string;
      userTranscript: string;
    };

    if (!targetSentence || !userTranscript) {
      return NextResponse.json({ error: 'targetSentence and userTranscript are required' }, { status: 400 });
    }

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      messages: [
        {
          role: 'user',
          content: `You are a certified IELTS speaking examiner evaluating a Japanese speaker's oral reading performance.

## Task
Compare the user's spoken transcript (captured by speech recognition) against the target sentence and evaluate using the official IELTS Speaking Band Descriptors.

## Target sentence (what they should have said):
"${targetSentence}"

## User's transcript (what speech recognition captured):
"${userTranscript}"

## Evaluation criteria — IELTS Speaking Band Descriptors (adapted for oral reading)
Score each on the IELTS 0-9 scale (can use 0.5 increments, e.g. 6.5):

1. **Fluency & Coherence (FC)**: Flow and rhythm of speech. Did the speaker maintain a natural pace? Were there signs of hesitation, false starts, or fragmented delivery (indicated by incomplete phrases, repeated words, or garbled segments in the transcript)?

2. **Lexical Resource (LR)**: Appropriate word usage. Did the speaker produce the correct vocabulary? Were key content words captured accurately, or were they substituted/omitted (suggesting the speaker used simpler or incorrect words)?

3. **Grammatical Range & Accuracy (GRA)**: Were grammatical structures preserved? Did the speaker maintain correct word order, verb forms, articles, and prepositions? (Systematic omissions or substitutions in the transcript suggest grammatical difficulties in production.)

4. **Pronunciation (P)**: Clarity and intelligibility. Were words recognized correctly by speech recognition? Misrecognized words, phonetic substitutions, or garbled segments indicate pronunciation issues. Also consider whether stress patterns and connected speech features would have been natural.

**Overall** = arithmetic mean of the four scores (standard IELTS calculation), rounded to nearest 0.5.

## Important notes
- Speech recognition is imperfect. Minor artifacts (missing articles, slight variations) should be treated leniently — focus on patterns, not isolated errors.
- Large deviations (skipped phrases, completely different words, many missing words) indicate real issues.
- If the transcript is very short compared to the target, the speaker likely struggled significantly.
- Be fair but honest. A score of 6.0-6.5 represents a competent speaker with noticeable non-native features. 7.0+ represents good command. 8.0+ represents very proficient.

Return ONLY a valid JSON object (no markdown):
{
  "fluency_coherence": 0.0-9.0,
  "lexical_resource": 0.0-9.0,
  "grammatical_range": 0.0-9.0,
  "pronunciation": 0.0-9.0,
  "overall_score": 0.0-9.0,
  "feedback": "2-3 sentences of specific, encouraging feedback in Japanese. Reference the IELTS band level achieved. Mention what was done well and what needs work with specific examples from the transcript.",
  "improvements": "2-3 concrete, actionable tips in Japanese for improving to the next band level. Focus on specific sounds, word stress, linking patterns, or grammatical structures to practice."
}`,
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

    const result = JSON.parse(jsonText);

    const evaluation = createEvaluation(
      targetSentence,
      userTranscript,
      result.fluency_coherence,
      result.lexical_resource,
      result.grammatical_range,
      result.pronunciation,
      result.overall_score,
      result.feedback,
      result.improvements
    );

    return NextResponse.json(evaluation);
  } catch (error) {
    console.error('Evaluate error:', error);
    return NextResponse.json({ error: 'Failed to evaluate' }, { status: 500 });
  }
}
