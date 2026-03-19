'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import SpeechRecorder from '@/components/SpeechRecorder';

interface Passage {
  domain: string;
  sentence: string;
  translation: string;
  phrases_used: string[];
  tips: string;
}

interface PracticeData {
  passages: Passage[];
  unused_phrases: string[];
}

export default function PracticePage() {
  const [data, setData] = useState<PracticeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function generate() {
    setLoading(true);
    setError('');
    setData(null);
    try {
      const res = await fetch('/api/practice', { method: 'POST' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? res.statusText);
      }
      setData(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  const allUsedPhrases = data
    ? [...new Set(data.passages.flatMap((p) => p.phrases_used))]
    : [];

  return (
    <div className="space-y-6 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Today&apos;s Sentence</h1>
          <p className="text-slate-500 mt-1 text-sm">
            蓄積フレーズを使ったセンテンスで、文脈の中で定着させましょう
          </p>
        </div>
        <Button onClick={generate} disabled={loading}>
          {loading ? 'Generating...' : data ? 'Regenerate' : 'Generate'}
        </Button>
      </div>

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Passages */}
          <div className="space-y-4">
            {data.passages.map((passage, i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <Badge variant="secondary" className="text-xs">{passage.domain}</Badge>

                <p className="text-slate-900 leading-relaxed text-base">
                  {passage.sentence}
                </p>

                {passage.translation && (
                  <p className="text-slate-500 leading-relaxed text-sm">
                    {passage.translation}
                  </p>
                )}

                {passage.tips && (
                  <p className="text-xs text-slate-500 border-t border-slate-100 pt-2">
                    {passage.tips}
                  </p>
                )}

                {passage.phrases_used.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {passage.phrases_used.map((jp, j) => (
                      <span
                        key={j}
                        className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700"
                      >
                        {jp}
                      </span>
                    ))}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-3">
                  <SpeechRecorder targetSentence={passage.sentence} />
                </div>
              </div>
            ))}
          </div>

          {/* Phrase coverage */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-slate-700">
              フレーズカバレッジ: {allUsedPhrases.length} 件使用
              {data.unused_phrases.length > 0 && (
                <span className="text-slate-400 font-normal">
                  {' '}/ {data.unused_phrases.length} 件未使用
                </span>
              )}
            </h3>

            {data.unused_phrases.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 mb-1">未使用フレーズ:</p>
                <div className="flex flex-wrap gap-1.5">
                  {data.unused_phrases.map((jp, i) => (
                    <span
                      key={i}
                      className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-500"
                    >
                      {jp}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {!data && !loading && !error && (
        <div className="text-center py-16 text-slate-400">
          <p>「Generate」をクリックすると、蓄積されたフレーズを使った</p>
          <p>3つのセンテンスが生成されます。</p>
        </div>
      )}
    </div>
  );
}
