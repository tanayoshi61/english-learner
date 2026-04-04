import { NextRequest } from 'next/server';
import { extractPhrases, extractFromReading } from '@/lib/claude';
import { createSession, createExpressions } from '@/lib/db';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { text, title, sourceType } = body as { text: string; title?: string; sourceType?: string };

  if (!text) {
    return new Response(JSON.stringify({ error: 'text is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (text.length > 200000) {
    return new Response(JSON.stringify({ error: 'Input too large (max 200,000 characters)' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Stream NDJSON: progress lines + final result line
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const { phrases, expressions } = sourceType === 'reading'
          ? await extractFromReading(text, (progress) => {
              const line = JSON.stringify({ type: 'progress', ...progress }) + '\n';
              controller.enqueue(encoder.encode(line));
            })
          : await extractPhrases(text);

        let sessionId: number | undefined;
        if (title && title.trim()) {
          const session = createSession(title, text);
          sessionId = session.id;
        }

        if (expressions.length > 0) {
          createExpressions(sessionId ?? null, expressions);
        }

        const result = JSON.stringify({ type: 'result', results: phrases, expressions, sessionId }) + '\n';
        controller.enqueue(encoder.encode(result));
        controller.close();
      } catch (error) {
        console.error('Extract error:', error);
        const errLine = JSON.stringify({ type: 'error', error: 'Failed to extract phrases' }) + '\n';
        controller.enqueue(encoder.encode(errLine));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Transfer-Encoding': 'chunked',
      'Cache-Control': 'no-cache',
    },
  });
}
