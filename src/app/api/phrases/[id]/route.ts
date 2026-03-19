import { NextRequest, NextResponse } from 'next/server';
import { getPhraseById, updatePhrase, deletePhrase } from '@/lib/db';
import { Phrase } from '@/types';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const phrase = getPhraseById(Number(id));
    if (!phrase) {
      return NextResponse.json({ error: 'Phrase not found' }, { status: 404 });
    }
    return NextResponse.json(phrase);
  } catch (error) {
    console.error('GET phrase error:', error);
    return NextResponse.json({ error: 'Failed to fetch phrase' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { japanese, context, category } = body as Partial<
      Pick<Phrase, 'japanese' | 'context' | 'category'>
    >;

    const updated = updatePhrase(Number(id), { japanese, context, category });
    if (!updated) {
      return NextResponse.json({ error: 'Phrase not found' }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error('PUT phrase error:', error);
    return NextResponse.json({ error: 'Failed to update phrase' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    deletePhrase(Number(id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE phrase error:', error);
    return NextResponse.json({ error: 'Failed to delete phrase' }, { status: 500 });
  }
}
