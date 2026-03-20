import { NextRequest, NextResponse } from 'next/server';
import {
  getPhrases,
  createPhrase,
  createTranslation,
  createParaphrase,
  createReview,
} from '@/lib/db';
import { ExtractionResult, Phrase } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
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

    for (const extraction of phrases) {
      const phrase = createPhrase(
        sessionId ?? null,
        extraction.japanese,
        extraction.context,
        extraction.category
      );

      for (const t of extraction.translations) {
        const translation = createTranslation(
          phrase.id,
          t.english,
          t.pronunciation ?? null,
          t.register,
          t.usage_note,
          t.example_sentence
        );

        for (const p of t.paraphrases ?? []) {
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
        translations: extraction.translations.map((t, i) => ({
          id: i,
          phrase_id: phrase.id,
          english: t.english,
          pronunciation: t.pronunciation ?? null,
          register: t.register,
          usage_note: t.usage_note,
          example_sentence: t.example_sentence,
        })),
      });
    }

    return NextResponse.json(savedPhrases);
  } catch (error) {
    console.error('POST phrases error:', error);
    return NextResponse.json({ error: 'Failed to save phrases' }, { status: 500 });
  }
}
