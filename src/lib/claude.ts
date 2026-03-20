import Anthropic from '@anthropic-ai/sdk';
import { ExtractionResult } from '@/types';
import { getExistingJapanesePhrases, incrementFrequency } from '@/lib/db';

const client = new Anthropic();

interface ExtractionResponse {
  new_phrases: ExtractionResult[];
  found_existing: string[];
}

export async function extractPhrases(text: string): Promise<ExtractionResult[]> {
  const existingPhrases = getExistingJapanesePhrases();
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 16384,
    messages: [
      {
        role: 'user',
        content: `You are an expert in Japanese business language and meeting communication. Your task is to extract as many useful phrases as possible from the following Japanese meeting text.

## Extraction guidelines — be EXHAUSTIVE

Extract EVERY phrase that a Japanese-to-English learner would benefit from, including:
- Greetings and opening/closing remarks (挨拶、開始・終了の定型句)
- Agreements, acknowledgments, and backchanneling (同意、相槌: そうですね、なるほど、おっしゃる通り, etc.)
- Disagreements, objections, and hedging (反対、異論、婉曲表現)
- Requests, asks, and action items (依頼、お願い、アクションアイテム)
- Proposals and suggestions (提案: ～してはどうでしょうか、～を検討しませんか)
- Explanations and reasoning (説明・理由: ～というのは、～の背景として)
- Transitions and topic changes (話題転換: ちなみに、話は変わりますが、次に)
- Fillers and discourse markers (つなぎ表現: えーと、ちょっと、まあ)
- Conditionals and hypotheticals (条件・仮定: ～であれば、仮に～とすると)
- Reporting and quoting (報告・引用: ～とのことです、～によると)
- Decisions and conclusions (決定・結論: ～ということで、～に決まりました)
- Scheduling and follow-ups (日程・フォローアップ: ～までに、次回は)
- Politeness and honorific patterns (敬語パターン: ～いただけますか、～させていただきます)
- Domain-specific jargon or technical terms used in context
- Multi-word expressions and collocations, not just single words
- Subtle nuance phrases that are hard to translate directly

Aim for at least 15-30 phrases from a typical meeting transcript.
Skip elementary-level vocabulary and phrases (e.g., "thank you", "yes", "I think so", "good morning"). Focus on intermediate-to-advanced business expressions that require nuance to translate well.

For each phrase, provide:
- The Japanese phrase (as it appears or in its common form)
- Context explaining when/how it's used in meetings
- Category (greeting, agreement, disagreement, request, proposal, explanation, transition, filler, conditional, reporting, decision, scheduling, politeness, technical, other)
- 3-5 English translations with different registers (formal, neutral, casual), IPA pronunciation, usage notes, and example sentences
- For each translation, 2-3 paraphrases: alternative ways to express the same meaning, with IPA and a brief nuance note explaining how it differs

Return ONLY a valid JSON object (no markdown, no extra text) with this exact structure:
{
  "new_phrases": [
    {
      "japanese": "phrase in Japanese",
      "context": "description of when this phrase is used",
      "category": "category name",
      "translations": [
        {
          "english": "English translation",
          "pronunciation": "/IPA pronunciation of the English phrase/",
          "register": "formal" | "neutral" | "casual",
          "usage_note": "when and how to use this translation",
          "example_sentence": "example sentence using this translation",
          "paraphrases": [
            {
              "english": "Alternative way to say the same thing",
              "pronunciation": "/IPA/",
              "nuance": "How this differs from the main translation (tone, formality, emphasis)"
            }
          ]
        }
      ]
    }
  ],
  "found_existing": ["既存フレーズA", "既存フレーズB"]
}

- "new_phrases": newly extracted phrases (do NOT include any phrase from the existing list below)
- "found_existing": list of phrases from the existing list that appear (exactly or as a variation/conjugation) in the meeting text. Include a phrase if the speaker used it or a close variant.${existingPhrases.length > 0 ? `

## Existing phrases (do NOT extract again, but DO report in found_existing if they appear)
${existingPhrases.map((p) => `- ${p}`).join('\n')}` : ''}

Meeting text:
${text}`,
      },
    ],
  });

  const content = response.content[0];
  if (content.type !== 'text') {
    throw new Error('Unexpected response type from Claude');
  }

  let jsonText = content.text.trim();
  // Strip markdown code block if Claude wraps the response
  if (jsonText.startsWith('```')) {
    jsonText = jsonText.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }
  const parsed = JSON.parse(jsonText);

  // Support both old array format and new object format
  if (Array.isArray(parsed)) {
    return parsed as ExtractionResult[];
  }

  const result = parsed as ExtractionResponse;

  // Increment frequency for existing phrases found in the text
  if (result.found_existing && result.found_existing.length > 0) {
    incrementFrequency(result.found_existing);
  }

  return result.new_phrases ?? [];
}
