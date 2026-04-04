import { NextRequest, NextResponse } from 'next/server';
import {
  getPhrases,
  getPhrasesCount,
  getDb,
  createPhrase,
  createTranslation,
  createParaphrase,
  createReview,
} from '@/lib/db';
import { ExtractionResult, Phrase } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const countOnly = searchParams.get('countOnly');

    if (countOnly === 'true') {
      return NextResponse.json({ count: getPhrasesCount() });
    }

    const search = searchParams.get('search') ?? undefined;
    const category = searchParams.get('category') ?? undefined;

    const phrases = getPhrases(search, category);
    return NextResponse.json(phrases);
  } catch (error) {
    console.error('GET phrases error:', error);
    return NextResponse.json({ error: 'Failed to fetch phrases' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sessionId, phrases } = body as {
      sessionId?: number;
      phrases: ExtractionResult[];
    };

    if (!phrases || !Array.isArray(phrases)) {
      return NextResponse.json({ error: 'phrases array is required' }, { status: 400 });
    }

    const savedPhrases: Phrase[] = [];
    const database = getDb();

    const savePhrases = database.transaction(() => {
    for (const extraction of phrases) {
      // Skip entries with missing required fields
      if (!extraction.japanese || !extraction.translations?.length) {
        continue;
      }

      // Filter out translations with missing english
      const validTranslations = extraction.translations.filter((t) => t.english);
      if (validTranslations.length === 0) {
        continue;
      }

      const phrase = createPhrase(
        sessionId ?? null,
        extraction.japanese,
        extraction.context ?? null,
        extraction.category ?? null
      );

      for (const t of validTranslations) {
        const translation = createTranslation(
          phrase.id,
          t.english,
          t.pronunciation ?? null,
          t.register ?? 'neutral',
          t.usage_note ?? null,
          t.example_sentence ?? null
        );

        for (const p of t.paraphrases ?? []) {
          if (!p.english) continue;
          createParaphrase(
            translation.id,
            p.english,
            p.pronunciation ?? null,
            p.nuance ?? null
          );
        }
      }

      createReview(phrase.id);

      savedPhrases.push({
        ...phrase,
        translations: validTranslations.map((t, i) => ({
          id: i,
          phrase_id: phrase.id,
          english: t.english,
          pronunciation: t.pronunciation ?? null,
          register: t.register ?? 'neutral',
          usage_note: t.usage_note ?? null,
          example_sentence: t.example_sentence ?? null,
        })),
      });
    }
    }); // end transaction

    savePhrases();

    return NextResponse.json(savedPhrases);
  } catch (error) {
    console.error('POST phrases error:', error);
    return NextResponse.json({ error: 'Failed to save phrases' }, { status: 500 });
  }
}
