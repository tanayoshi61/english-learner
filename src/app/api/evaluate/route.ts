import { NextRequest, NextResponse } from 'next/server';
import { generateWithRetry } from '@/lib/claude';
import { createEvaluation, getEvaluations, getEvaluationStats } from '@/lib/db';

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

    if (targetSentence.length > 5000 || userTranscript.length > 5000) {
      return NextResponse.json({ error: 'Input too large' }, { status: 413 });
    }

    const responseText = await generateWithRetry(`You are an encouraging English speaking coach evaluating a Japanese speaker's READ-ALOUD performance. This is NOT free speech — the speaker is reading a given sentence aloud.

## Task
Compare the user's spoken transcript (captured by browser SpeechRecognition API) against the target sentence.

## Target sentence:
<user_input>
${targetSentence}
</user_input>

## User's transcript (from speech recognition):
<user_input>
${userTranscript}
</user_input>

## Speech recognition context
The transcript was produced by a high-accuracy speech-to-text model (Gemini, ~3% WER). The transcript is highly reliable, so you can trust it as a close representation of what the speaker actually said. Minor discrepancies (e.g., homophones like "their"/"there") may still occur but are rare.

## Evaluation criteria (IELTS-inspired, adapted for read-aloud task)
Score each on 0-9 scale (0.5 increments). Since this is a read-aloud task, the baseline should be GENEROUS:

1. **Fluency & Coherence (FC)**: Did the speaker read through the sentence smoothly?
   - 8-9: Smooth, natural flow with good rhythm
   - 7-7.5: Mostly smooth with minor hesitations
   - 5-6.5: Noticeable pauses or restarts but completed the sentence
   - Below 5: Only if the transcript shows severe fragmentation or the speaker clearly couldn't complete the sentence

2. **Lexical Resource (LR)**: Were content words (nouns, verbs, adjectives, adverbs) produced correctly?
   - Since this is reading aloud, start from 8.0 as baseline. Only deduct for clearly wrong content words.
   - Function word omissions (a, the, of, to) should NOT reduce this score — speech recognition drops these routinely.
   - Score 7+ unless multiple key content words were clearly wrong or missing.

3. **Grammatical Range & Accuracy (GRA)**: Were grammatical structures maintained in the reading?
   - Since the speaker is reading, not generating grammar, start from 8.0 as baseline.
   - Only deduct if word ORDER was clearly changed, or if structural words were consistently wrong (not just dropped by speech recognition).
   - Score 7+ unless the transcript shows the speaker significantly restructured the sentence.

4. **Pronunciation (P)**: Were words intelligible enough for speech recognition to capture them?
   - High match rate = good pronunciation. Count the proportion of content words correctly recognized.
   - 8-9: Most content words recognized correctly
   - 7-7.5: Majority recognized, a few misheard
   - 5-6.5: Several content words misrecognized, suggesting pronunciation gaps
   - Below 5: Only if most words were unrecognizable

**Overall** = arithmetic mean of the four scores, rounded to nearest 0.5.

## Scoring philosophy
- A speaker who reads the sentence and gets ~80%+ of content words recognized should score 7.0+ overall.
- A speaker who reads the sentence and gets ~90%+ should score 7.5-8.0+.
- Reserve scores below 6.0 for cases where the speaker clearly struggled to produce the sentence.
- Be encouraging. The goal is to motivate continued practice.

Return ONLY a valid JSON object (no markdown):
{
  "fluency_coherence": 0.0-9.0,
  "lexical_resource": 0.0-9.0,
  "grammatical_range": 0.0-9.0,
  "pronunciation": 0.0-9.0,
  "overall_score": 0.0-9.0,
  "feedback": "2-3 sentences in Japanese. Be specific and encouraging. Highlight what was done well FIRST, then mention 1-2 areas to improve. If scores are 7+, emphasize the positives.",
  "improvements": "1-2 sentence summary in Japanese of what to focus on next.",
  "drills": [
    {
      "word": "the problematic English word or short phrase",
      "ipa": "/IPA transcription/",
      "issue": "Brief explanation in Japanese of what went wrong and why",
      "tip": "Concrete mouth/tongue position or technique tip in Japanese (e.g., 舌先を上の歯茎につけて...)",
      "practice_phrase": "A short 3-7 word phrase containing this word for focused practice"
    }
  ]
}

## drills guidelines
- Include 1-3 drills, one per problematic word/sound identified.
- If pronunciation was good (score 7.5+), include 1 drill for polish. If poor, include 2-3.
- Each drill targets ONE specific word or sound. Be precise about the IPA.
- The practice_phrase should be short and easy to repeat multiple times.
- If no clear pronunciation issues exist, return an empty drills array.`);

    let jsonText = responseText.trim();
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
    }

    const result = JSON.parse(jsonText);

    // Clamp scores to 0-9 range
    const clamp = (v: number) => Math.max(0, Math.min(9, Number(v) || 0));
    result.fluency_coherence = clamp(result.fluency_coherence);
    result.lexical_resource = clamp(result.lexical_resource);
    result.grammatical_range = clamp(result.grammatical_range);
    result.pronunciation = clamp(result.pronunciation);
    result.overall_score = clamp(result.overall_score);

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

    return NextResponse.json({ ...evaluation, drills: result.drills ?? [] });
  } catch (error) {
    console.error('Evaluate error:', error);
    return NextResponse.json({ error: 'Failed to evaluate' }, { status: 500 });
  }
}
