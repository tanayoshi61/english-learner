import { NextRequest, NextResponse } from 'next/server';
import { extractPhrases } from '@/lib/claude';
import { createSession, createExpressions } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, title } = body as { text: string; title?: string };

    if (!text) {
      return NextResponse.json({ error: 'text is required' }, { status: 400 });
    }

    const { phrases, expressions } = await extractPhrases(text);

    let sessionId: number | undefined;
    if (title && title.trim()) {
      const session = createSession(title, text);
      sessionId = session.id;
    }

    // Store extracted expressions in the expression bank
    if (expressions.length > 0) {
      createExpressions(sessionId ?? null, expressions);
    }

    return NextResponse.json({ results: phrases, expressions, sessionId });
  } catch (error) {
    console.error('Extract error:', error);
    return NextResponse.json({ error: 'Failed to extract phrases' }, { status: 500 });
  }
}
