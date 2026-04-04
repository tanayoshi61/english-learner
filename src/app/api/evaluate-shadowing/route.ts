import { NextRequest, NextResponse } from 'next/server';
import { generateWithRetry } from '@/lib/claude';
import { createTrainingResult } from '@/lib/db';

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

    if (targetSentence.length > 5000 || userTranscript.length > 5000) {
      return NextResponse.json({ error: 'Input too large' }, { status: 413 });
    }

    const responseText = await generateWithRetry(`You are an encouraging English speaking coach evaluating a Japanese speaker's SHADOWING performance. The user listened to a sentence and simultaneously repeated it aloud. Their speech was transcribed by a high-accuracy model (Gemini, ~3% WER).

## Target sentence (what was spoken by TTS):
<user_input>
${targetSentence}
</user_input>

## User's transcript (from speech recognition):
<user_input>
${userTranscript}
</user_input>

## Evaluation criteria (0-9 scale, 0.5 increments)

1. **reproduction_accuracy**: How closely did the user reproduce the original words?
2. **fluency**: Was the speech smooth and continuous, or fragmented?
3. **pronunciation**: Were words intelligible enough for speech recognition to capture them?
4. **rhythm_timing**: Did the user maintain natural English rhythm and stress patterns?
5. **overall_score**: Arithmetic mean of the four scores, rounded to nearest 0.5.

## Scoring philosophy
- A user who reproduces ~80%+ of content words should score 7.0+ overall.
- A user who reproduces ~90%+ should score 7.5-8.0+.
- Be encouraging. Shadowing is difficult for non-native speakers.

Return ONLY a valid JSON object (no markdown):
{
  "reproduction_accuracy": 0.0-9.0,
  "fluency": 0.0-9.0,
  "pronunciation": 0.0-9.0,
  "rhythm_timing": 0.0-9.0,
  "overall_score": 0.0-9.0,
  "feedback": "2-3 sentences in Japanese. Be encouraging. Highlight what was done well FIRST.",
  "improvements": "1-2 sentence summary in Japanese of what to focus on next.",
  "drills": [
    {
      "word": "problematic English word",
      "ipa": "/IPA/",
      "issue": "Japanese explanation of the issue",
      "tip": "Concrete pronunciation tip in Japanese",
      "practice_phrase": "Short 3-7 word phrase for focused practice"
    }
  ]
}

## drills guidelines
- Include 1-3 drills for words that were misrecognized or dropped.
- If overall score is 7.5+, include 1 drill for polish. If lower, include 2-3.
- If no clear issues, return an empty drills array.`);

    let jsonText = responseText.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
    }

    const result = JSON.parse(jsonText);

    const clamp = (v: number) => Math.max(0, Math.min(9, Number(v) || 0));
    result.reproduction_accuracy = clamp(result.reproduction_accuracy);
    result.fluency = clamp(result.fluency);
    result.pronunciation = clamp(result.pronunciation);
    result.rhythm_timing = clamp(result.rhythm_timing);
    result.overall_score = clamp(result.overall_score);

    createTrainingResult(
      'shadowing',
      targetSentence,
      userTranscript,
      null,
      result.overall_score,
      JSON.stringify({
        reproduction_accuracy: result.reproduction_accuracy,
        fluency: result.fluency,
        pronunciation: result.pronunciation,
        rhythm_timing: result.rhythm_timing,
      }),
      result.feedback,
      result.improvements
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error('Evaluate shadowing error:', error);
    return NextResponse.json({ error: 'Failed to evaluate shadowing' }, { status: 500 });
  }
}
