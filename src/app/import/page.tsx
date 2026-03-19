'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import TextInput from '@/components/TextInput';
import type { FileEntry } from '@/components/TextInput';
import type { ExtractionResult } from '@/types';

export default function ImportPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState('');

  async function extractOne(text: string, title: string): Promise<{ results: ExtractionResult[]; sessionId?: number }> {
    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, title }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error ?? res.statusText);
    }
    const data = await res.json();
    return { results: data.results ?? data, sessionId: data.sessionId };
  }

  async function handleSubmit(text: string, title: string) {
    setIsLoading(true);
    try {
      const { results, sessionId } = await extractOne(text, title);
      sessionStorage.setItem('extractionResults', JSON.stringify(results));
      if (sessionId) {
        sessionStorage.setItem('sessionId', String(sessionId));
      }
      router.push('/review');
    } catch (e) {
      alert(`抽出に失敗しました: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsLoading(false);
      setProgress('');
    }
  }

  async function handleSubmitBatch(files: FileEntry[]) {
    setIsLoading(true);
    const allResults: ExtractionResult[] = [];
    const errors: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setProgress(`${i + 1} / ${files.length} 件を処理中: ${file.name}`);
      try {
        const { results } = await extractOne(file.text, file.name);
        allResults.push(...results);
      } catch (e) {
        errors.push(`${file.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (allResults.length > 0) {
      sessionStorage.setItem('extractionResults', JSON.stringify(allResults));
      sessionStorage.removeItem('sessionId');
      if (errors.length > 0) {
        alert(`一部ファイルでエラーが発生しました:\n${errors.join('\n')}`);
      }
      router.push('/review');
    } else {
      alert(`すべてのファイルで抽出に失敗しました:\n${errors.join('\n')}`);
    }

    setIsLoading(false);
    setProgress('');
  }

  return (
    <div className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">テキストをインポート</h1>
        <p className="text-slate-500 mt-1 text-sm">
          会議の文字起こしや議事録を貼り付けて、英語フレーズを自動抽出します
        </p>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <TextInput onSubmit={handleSubmit} onSubmitBatch={handleSubmitBatch} isLoading={isLoading} />
        {progress && (
          <p className="mt-3 text-sm text-slate-500 animate-pulse">{progress}</p>
        )}
      </div>
    </div>
  );
}
