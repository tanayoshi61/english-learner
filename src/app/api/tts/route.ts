import { NextRequest, NextResponse } from 'next/server';
import { EdgeTTS } from '@edge-tts/universal';

export async function POST(request: NextRequest) {
  try {
    const { text } = (await request.json()) as { text: string };
    if (!text) {
      return NextResponse.json({ error: 'text is required' }, { status: 400 });
    }

    const tts = new EdgeTTS(text, 'en-US-AndrewMultilingualNeural');
    const result = await tts.synthesize();

    return new NextResponse(result.audio, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (error) {
    console.error('TTS error:', error);
    return NextResponse.json({ error: 'Failed to generate speech' }, { status: 500 });
  }
}
