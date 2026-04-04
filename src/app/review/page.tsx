'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ExtractionResultComponent from '@/components/ExtractionResult';
import type { ExtractionResult } from '@/types';

export default function ReviewPage() {
  const [results, setResults] = useState<ExtractionResult[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem('extractionResults');
    if (raw) {
      try {
        setResults(JSON.parse(raw));
      } catch {
        setResults([]);
      }
    } else {
      setResults([]);
    }
  }, []);

  async function handleSave(selected: ExtractionResult[]) {
    setIsSaving(true);
    try {
      const sessionId = sessionStorage.getItem('sessionId');
      const res = await fetch('/api/phrases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionId ? Number(sessionId) : undefined,
          phrases: selected,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSaveError(`保存に失敗しました: ${err.error ?? res.statusText}`);
        return;
      }
      sessionStorage.removeItem('extractionResults');
      sessionStorage.removeItem('sessionId');
      setSaved(true);
    } catch (e) {
      setSaveError(`エラーが発生しました: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsSaving(false);
    }
  }

  if (results === null) {
    return (
      <div className="py-6 space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">抽出結果を確認</h1>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="py-6 space-y-4 text-center">
        <h1 className="text-2xl font-bold text-slate-900">抽出結果を確認</h1>
        <p className="text-slate-500">抽出結果がありません。</p>
        <Link href="/import" className="text-slate-700 underline text-sm">
          インポートページへ戻る
        </Link>
      </div>
    );
  }

  if (saved) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-2xl font-bold text-green-600">保存しました</p>
        <p className="text-slate-500">フレーズが正常に保存されました。</p>
        <div className="flex gap-3 justify-center">
          <Link
            href="/cards"
            className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700"
          >
            復習を始める
          </Link>
          <Link
            href="/browse"
            className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50"
          >
            フレーズを一覧で見る
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">抽出結果を確認</h1>
        <p className="text-slate-500 mt-1 text-sm">
          保存するフレーズを選択してください
        </p>
      </div>

      {saveError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm flex justify-between items-start">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError(null)} className="text-red-400 hover:text-red-600 ml-2 shrink-0">✕</button>
        </div>
      )}
      <ExtractionResultComponent results={results} onSave={handleSave} isSaving={isSaving} />
    </div>
  );
}
