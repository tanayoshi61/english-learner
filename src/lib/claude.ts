import Groq from 'groq-sdk';
import { GoogleGenAI } from '@google/genai';
import { ExtractionResult } from '@/types';
import { getExistingJapanesePhrases, incrementFrequency } from '@/lib/db';

function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY environment variable is not set');
  return new Groq({ apiKey });
}

function getGeminiClient() {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) throw new Error('GOOGLE_AI_API_KEY environment variable is not set');
  return new GoogleGenAI({ apiKey });
}

// Groq models (primary) → Gemini models (fallback)
const MODEL_CHAIN = [
  { provider: 'groq' as const, model: 'llama-3.3-70b-versatile' },
  { provider: 'gemini' as const, model: 'gemini-2.5-flash' },
  { provider: 'gemini' as const, model: 'gemini-2.0-flash' },
];

export interface ExtractedExpression {
  english: string;
  category: 'collocation' | 'idiom' | 'discourse_marker' | 'hedge' | 'phrasal_verb' | 'domain_term';
  context_note: string;
  example_usage: string;
}

interface ExtractionResponse {
  new_phrases: ExtractionResult[];
  found_existing: string[];
  expressions: ExtractedExpression[];
}

function parseJsonResponse(text: string): unknown {
  let jsonText = text.trim();
  if (jsonText.startsWith('```')) {
    jsonText = jsonText.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }
  return JSON.parse(jsonText);
}

/**
 * Generate text with automatic model fallback: Groq → Gemini 2.5 Flash → Gemini 2.0 Flash.
 * Returns the response text string.
 */
export async function generateWithRetry(prompt: string, maxRetries = 3): Promise<string> {
  for (const { provider, model } of MODEL_CHAIN) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (provider === 'groq') {
          const res = await getGroqClient().chat.completions.create({
            model,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
            response_format: { type: 'json_object' },
          });
          const text = res.choices[0]?.message?.content;
          if (!text) throw new Error('Empty response from Groq');
          return text;
        } else {
          const res = await getGeminiClient().models.generateContent({
            model,
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            config: {
              responseMimeType: 'application/json',
            },
          });
          const text = res.text;
          if (!text) throw new Error('Empty response from Gemini');
          return text;
        }
      } catch (err: unknown) {
        const status = (err as { status?: number }).status;
        const errStr = String(err);

        if (status === 429) {
          // Daily quota exhausted → skip to next model
          if (errStr.includes('PerDay') || errStr.includes('rate_limit')) {
            console.log(`Quota exhausted for ${provider}/${model}, falling back...`);
            break;
          }
          // Per-minute rate limit → wait and retry
          if (attempt < maxRetries) {
            const retryMatch = errStr.match(/retryDelay":"(\d+)s/) || errStr.match(/try again in (\d+[\.\d]*)s/);
            const waitSec = retryMatch ? Math.ceil(parseFloat(retryMatch[1])) + 2 : 15 * (attempt + 1);
            console.log(`Rate limited (${provider}/${model}), waiting ${waitSec}s... (retry ${attempt + 1}/${maxRetries})`);
            await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
            continue;
          }
        }

        // Other error or retries exhausted → try next model
        console.log(`${provider}/${model} failed: ${errStr.slice(0, 200)}, falling back...`);
        break;
      }
    }
  }
  throw new Error('All models exhausted');
}

/**
 * Gemini-only multimodal generation (for audio transcription etc.)
 */
export async function generateMultimodal(
  params: Omit<Parameters<ReturnType<typeof getGeminiClient>['models']['generateContent']>[0], 'model'>,
): Promise<string> {
  const gemini = getGeminiClient();
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  for (const model of models) {
    try {
      const res = await gemini.models.generateContent({ ...params, model });
      if (res.text) return res.text;
    } catch (err: unknown) {
      console.log(`Gemini ${model} multimodal failed, trying next...`);
      if (model === models[models.length - 1]) throw err;
    }
  }
  throw new Error('Multimodal generation failed');
}

export async function extractPhrases(text: string): Promise<{ phrases: ExtractionResult[]; expressions: ExtractedExpression[] }> {
  const existingPhrases = getExistingJapanesePhrases();
  const prompt = `You are an expert in Japanese business language and meeting communication. Your task is to extract as many useful phrases as possible from the following Japanese meeting text.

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

## Expression & Vocabulary extraction

In addition to phrases, extract English EXPRESSIONS and VOCABULARY PATTERNS that appear in or are relevant to the meeting context. These are the natural English collocations, idioms, discourse markers, hedging expressions, phrasal verbs, and domain terms that a native speaker would use when discussing the same topics. Extract 10-20 expressions per import.

Categories:
- **collocation**: natural word pairings (e.g., "address concerns", "align on priorities", "drive adoption")
- **idiom**: figurative expressions (e.g., "circle back", "at the end of the day", "move the needle")
- **discourse_marker**: connectors and transitions (e.g., "having said that", "on a related note", "to that end")
- **hedge**: softening/qualifying language (e.g., "it seems to me that", "I would argue", "arguably")
- **phrasal_verb**: multi-word verbs (e.g., "follow up on", "push back on", "sign off on")
- **domain_term**: subject-specific vocabulary (e.g., "stakeholder alignment", "sprint velocity", "burn rate")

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
  "expressions": [
    {
      "english": "the English expression or collocation",
      "category": "collocation" | "idiom" | "discourse_marker" | "hedge" | "phrasal_verb" | "domain_term",
      "context_note": "Brief Japanese explanation of when/how to use this expression in meetings",
      "example_usage": "A natural example sentence using this expression in context"
    }
  ],
  "found_existing": ["既存フレーズA", "既存フレーズB"]
}

- "new_phrases": newly extracted phrases (do NOT include any phrase from the existing list below)
- "found_existing": list of phrases from the existing list that appear (exactly or as a variation/conjugation) in the meeting text. Include a phrase if the speaker used it or a close variant.${existingPhrases.length > 0 ? `

## Existing phrases (do NOT extract again, but DO report in found_existing if they appear)
${existingPhrases.map((p) => `- ${p}`).join('\n')}` : ''}

Meeting text:
${text}`;

  const content = await generateWithRetry(prompt);
  const parsed = parseJsonResponse(content);

  if (Array.isArray(parsed)) {
    return { phrases: parsed as ExtractionResult[], expressions: [] };
  }

  const result = parsed as ExtractionResponse;

  if (result.found_existing && result.found_existing.length > 0) {
    incrementFrequency(result.found_existing);
  }

  return {
    phrases: result.new_phrases ?? [],
    expressions: result.expressions ?? [],
  };
}

async function extractFromReadingChunk(text: string, existingPhrases: string[]): Promise<{ phrases: ExtractionResult[]; expressions: ExtractedExpression[]; foundExisting: string[] }> {
  const prompt = `You are an expert English vocabulary instructor for Japanese learners. Extract as many useful English vocabulary items as possible from the following English text (novel, article, essay, etc.).

## Extraction guidelines — be MAXIMALLY EXHAUSTIVE

You MUST extract at minimum 40 items. Go through the text sentence by sentence and extract EVERY word and phrase worth learning:

- **Vocabulary**: ALL words beyond JLPT N2 / CEFR B1 level. When in doubt, include it.
- **Idioms & figurative language**: every metaphor, simile, idiomatic expression
- **Phrasal verbs**: ALL multi-word verbs (e.g., "come across as", "bring up", "put off")
- **Collocations**: ALL natural word pairings (e.g., "make a decision", "heavy rain")
- **Literary/stylistic expressions**: narrative techniques, descriptive phrases
- **Domain-specific terms**: technical or specialized vocabulary
- **Connectors & discourse markers**: sophisticated transitions
- **Nuanced adjectives/adverbs**: words conveying subtle meaning
- **Cultural references**: expressions requiring cultural context
- **Preposition patterns**: non-obvious preposition usage (e.g., "insist on", "result in")
- **Formal/informal register shifts**: words that change tone

IMPORTANT: Extract BOTH single words AND multi-word expressions. If a sentence contains 3 learnable items, extract all 3. Do NOT be conservative.

For each item, provide:
- Japanese equivalent (natural translation)
- Context explaining meaning and usage
- Category (vocabulary, idiom, phrasal_verb, collocation, literary, technical, connector, nuance, cultural, preposition, other)
- 2-3 English translations with different registers, IPA, usage notes, example sentences
- For each translation, 1-2 paraphrases with nuance notes

## Expression & Vocabulary Patterns

Also extract 20-40 reusable English EXPRESSIONS and VOCABULARY PATTERNS. Categories:
- **collocation**: natural word pairings
- **idiom**: figurative expressions
- **discourse_marker**: connectors and transitions
- **hedge**: softening/qualifying language
- **phrasal_verb**: multi-word verbs
- **domain_term**: subject-specific vocabulary

Return ONLY valid JSON (no markdown):
{
  "new_phrases": [
    {
      "japanese": "日本語訳",
      "context": "meaning and usage explanation",
      "category": "category",
      "translations": [
        {
          "english": "English word/phrase",
          "pronunciation": "/IPA/",
          "register": "formal" | "neutral" | "casual",
          "usage_note": "when/how to use",
          "example_sentence": "example in different context",
          "paraphrases": [
            { "english": "synonym", "pronunciation": "/IPA/", "nuance": "difference" }
          ]
        }
      ]
    }
  ],
  "expressions": [
    {
      "english": "expression",
      "category": "collocation" | "idiom" | "discourse_marker" | "hedge" | "phrasal_verb" | "domain_term",
      "context_note": "Japanese explanation",
      "example_usage": "example sentence"
    }
  ],
  "found_existing": ["既存フレーズA"]
}

- "new_phrases": newly extracted items (do NOT include any from the existing list)
- "found_existing": existing phrases found in the text${existingPhrases.length > 0 ? `

## Existing phrases (do NOT extract again, report in found_existing if they appear)
${existingPhrases.map((p) => `- ${p}`).join('\n')}` : ''}

Text to analyze:
${text}`;

  const content = await generateWithRetry(prompt);
  const parsed = parseJsonResponse(content);

  if (Array.isArray(parsed)) {
    return { phrases: parsed as ExtractionResult[], expressions: [], foundExisting: [] };
  }

  const result = parsed as ExtractionResponse;
  return {
    phrases: result.new_phrases ?? [],
    expressions: result.expressions ?? [],
    foundExisting: result.found_existing ?? [],
  };
}

export interface ExtractionProgress {
  current: number;
  total: number;
  phase: 'extracting' | 'waiting';
}

export async function extractFromReading(
  text: string,
  onProgress?: (progress: ExtractionProgress) => void,
): Promise<{ phrases: ExtractionResult[]; expressions: ExtractedExpression[] }> {
  const { chunkText } = await import('@/lib/chunker');
  const existingPhrases = getExistingJapanesePhrases();

  const chunks = chunkText(text, 10000);

  const allPhrases: ExtractionResult[] = [];
  const allExpressions: ExtractedExpression[] = [];
  const allFoundExisting: string[] = [];

  for (let i = 0; i < chunks.length; i++) {
    if (i > 0) {
      onProgress?.({ current: i, total: chunks.length, phase: 'waiting' });
      // Short delay between requests (Groq handles 14,400/day)
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    onProgress?.({ current: i + 1, total: chunks.length, phase: 'extracting' });
    const r = await extractFromReadingChunk(chunks[i], existingPhrases);
    allPhrases.push(...r.phrases);
    allExpressions.push(...r.expressions);
    allFoundExisting.push(...r.foundExisting);
  }

  const uniqueFound = [...new Set(allFoundExisting)];
  if (uniqueFound.length > 0) {
    incrementFrequency(uniqueFound);
  }

  const seenPhrases = new Set<string>();
  const dedupedPhrases = allPhrases.filter((p) => {
    if (!p.japanese) return false;
    const key = p.japanese.toLowerCase();
    if (seenPhrases.has(key)) return false;
    seenPhrases.add(key);
    return true;
  });

  const seenExpressions = new Set<string>();
  const dedupedExpressions = allExpressions.filter((e) => {
    if (!e.english) return false;
    const key = e.english.toLowerCase();
    if (seenExpressions.has(key)) return false;
    seenExpressions.add(key);
    return true;
  });

  return {
    phrases: dedupedPhrases,
    expressions: dedupedExpressions,
  };
}

export async function translateJapaneseToEnglish(text: string): Promise<string> {
  const { chunkText } = await import('@/lib/chunker');
  const chunks = chunkText(text, 12000);

  const translated: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    const content = await generateWithRetry(
      `Translate the following Japanese text into natural, fluent English. Preserve paragraph breaks and structure. Do not summarize or omit any content. Keep proper nouns as-is when appropriate. Output ONLY the English translation, no commentary.\n\n${chunks[i]}`
    );
    translated.push(content);
  }

  return translated.join('\n\n');
}
