import { NextRequest, NextResponse } from 'next/server';
import { generateMultimodal } from '@/lib/claude';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio') as File | null;

    if (!audioFile) {
      return NextResponse.json({ error: 'audio file is required' }, { status: 400 });
    }

    const MAX_SIZE = 25 * 1024 * 1024; // 25MB
    if (audioFile.size > MAX_SIZE) {
      return NextResponse.json({ error: 'Audio file too large (max 25MB)' }, { status: 413 });
    }

    const ALLOWED_TYPES = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg'];
    if (audioFile.type && !ALLOWED_TYPES.includes(audioFile.type)) {
      return NextResponse.json({ error: 'Unsupported audio format' }, { status: 415 });
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString('base64');

    const transcript = await generateMultimodal({
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: audioFile.type || 'audio/webm',
                data: base64Audio,
              },
            },
            {
              text: 'Transcribe the following audio exactly as spoken. Return only the transcription text, nothing else. If the audio is silent or unintelligible, return an empty string.',
            },
          ],
        },
      ],
    });

    return NextResponse.json({ transcript: transcript.trim() });
  } catch (error) {
    console.error('Transcribe error:', error);
    return NextResponse.json({ error: 'Failed to transcribe audio' }, { status: 500 });
  }
}
