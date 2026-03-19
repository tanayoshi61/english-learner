import { NextRequest, NextResponse } from 'next/server';
import { getDueReviews, getPhraseById, updateReview, retirePhrase } from '@/lib/db';
import { calculateNextReview } from '@/lib/srs';
import { SRSRating } from '@/types';

export async function GET() {
  try {
    const phrases = getDueReviews();
    return NextResponse.json(phrases);
  } catch (error) {
    console.error('GET review error:', error);
    return NextResponse.json({ error: 'Failed to fetch due reviews' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { phraseId, rating } = body as { phraseId: number; rating: SRSRating };

    if (!phraseId || !rating) {
      return NextResponse.json({ error: 'phraseId and rating are required' }, { status: 400 });
    }

    const phrase = getPhraseById(phraseId);
    if (!phrase) {
      return NextResponse.json({ error: 'Phrase not found' }, { status: 404 });
    }
    if (!phrase.review) {
      return NextResponse.json({ error: 'No review record for this phrase' }, { status: 404 });
    }

    if (rating === 'retire') {
      retirePhrase(phraseId);
      return NextResponse.json({ retired: true });
    }

    const { easeFactor, interval, repetitions, nextReview } = calculateNextReview(
      rating,
      phrase.review.ease_factor,
      phrase.review.interval,
      phrase.review.repetitions
    );

    updateReview(phraseId, easeFactor, interval, repetitions, nextReview);

    const updatedPhrase = getPhraseById(phraseId);
    return NextResponse.json(updatedPhrase?.review);
  } catch (error) {
    console.error('POST review error:', error);
    return NextResponse.json({ error: 'Failed to update review' }, { status: 500 });
  }
}
