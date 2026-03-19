'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import TextInput from '@/components/TextInput';
import type { FileEntry } from '@/components/TextInput';
import type { ExtractionResult } from '@/types';

interface BatchProgress {
  total: number;
  completed: number;
  statuses: ('pending' | 'loading' | 'done' | 'error')[];
  fileNames: string[];
}

export default function ImportPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [batch, setBatch] = useState<BatchProgress | null>(null);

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
    setBatch({ total: 1, completed: 0, statuses: ['loading'], fileNames: [title || 'テキスト'] });
    try {
      const { results, sessionId } = await extractOne(text, title);
      setBatch((prev) => prev && ({ ...prev, completed: 1, statuses: ['done'] }));
      sessionStorage.setItem('extractionResults', JSON.stringify(results));
      if (sessionId) {
        sessionStorage.setItem('sessionId', String(sessionId));
      }
      router.push('/review');
    } catch (e) {
      setBatch((prev) => prev && ({ ...prev, completed: 1, statuses: ['error'] }));
      alert(`抽出に失敗しました: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmitBatch(files: FileEntry[]) {
    setIsLoading(true);
    const statuses: ('pending' | 'loading' | 'done' | 'error')[] = files.map(() => 'pending');
    const fileNames = files.map((f) => f.name);
    setBatch({ total: files.length, completed: 0, statuses: [...statuses], fileNames });

    const allResults: ExtractionResult[] = [];
    const errors: string[] = [];
    let completed = 0;

    // Process concurrently with Promise.allSettled
    const promises = files.map(async (file, i) => {
      statuses[i] = 'loading';
      setBatch((prev) => prev && ({ ...prev, statuses: [...statuses] }));
      try {
        const { results } = await extractOne(file.text, file.name);
        statuses[i] = 'done';
        completed++;
        allResults.push(...results);
      } catch (e) {
        statuses[i] = 'error';
        completed++;
        errors.push(`${file.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
      setBatch((prev) => prev && ({ ...prev, completed, statuses: [...statuses] }));
    });

    await Promise.allSettled(promises);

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
  }

  const progressPercent = batch ? Math.round((batch.completed / batch.total) * 100) : 0;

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

        {batch && isLoading && (
          <div className="mt-4 space-y-3">
            {/* Progress bar */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-slate-700">
                  {batch.completed} / {batch.total} 件完了
                </span>
                <span className="text-sm text-slate-500">{progressPercent}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div
                  className="bg-slate-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Per-file status */}
            {batch.total > 1 && (
              <div className="space-y-1">
                {batch.fileNames.map((name, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span className="w-4 text-center">
                      {batch.statuses[i] === 'done' && <span className="text-green-500">✓</span>}
                      {batch.statuses[i] === 'error' && <span className="text-red-500">✕</span>}
                      {batch.statuses[i] === 'loading' && <span className="text-slate-400 animate-spin inline-block">⟳</span>}
                      {batch.statuses[i] === 'pending' && <span className="text-slate-300">○</span>}
                    </span>
                    <span className={`truncate ${
                      batch.statuses[i] === 'loading' ? 'text-slate-700' :
                      batch.statuses[i] === 'done' ? 'text-slate-400' :
                      batch.statuses[i] === 'error' ? 'text-red-400' :
                      'text-slate-400'
                    }`}>
                      {name}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
