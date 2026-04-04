import { NextRequest, NextResponse } from 'next/server';
import { PDFParse } from 'pdf-parse';
import { detectLanguage } from '@/lib/language';
import { translateJapaneseToEnglish } from '@/lib/claude';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (buffer.length > 50 * 1024 * 1024) {
      return NextResponse.json({ error: 'File exceeds maximum size of 50MB' }, { status: 413 });
    }

    let rawText: string;
    let pageCount: number;
    try {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      const textResult = await parser.getText();
      const info = await parser.getInfo();
      rawText = textResult.text?.trim() ?? '';
      pageCount = info.total ?? 0;
      await parser.destroy();
    } catch {
      return NextResponse.json(
        { error: 'PDFを解析できませんでした。ファイルが破損しているか、パスワードで保護されている可能性があります。' },
        { status: 422 }
      );
    }

    if (!rawText || rawText.length < 50) {
      return NextResponse.json(
        { error: 'このPDFはテキストを含んでいないようです。テキスト選択可能なPDFをご使用ください。' },
        { status: 422 }
      );
    }

    const language = detectLanguage(rawText);
    let text = rawText;
    let wasTranslated = false;

    if (language === 'ja') {
      text = await translateJapaneseToEnglish(rawText);
      wasTranslated = true;
    }

    return NextResponse.json({
      text,
      originalLanguage: language,
      wasTranslated,
      pageCount,
    });
  } catch (error) {
    console.error('PDF parse error:', error);
    return NextResponse.json({ error: 'PDF処理中にエラーが発生しました' }, { status: 500 });
  }
}
