'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import DictationMode from '@/components/DictationMode';
import ShadowingMode from '@/components/ShadowingMode';

const STORAGE_KEY = 'training-practice-data';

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

type Tab = 'dictation' | 'shadowing';

export default function TrainingPage() {
  const [data, setData] = useState<PracticeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>('dictation');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setData(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  async function generate() {
    setLoading(true);
    setError('');
    setData(null);
    setSelectedIdx(null);
    try {
      const res = await fetch('/api/practice', { method: 'POST' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? res.statusText);
      }
      const newData = await res.json();
      setData(newData);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newData));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function handleNext() {
    if (!data) return;
    const nextIdx = (selectedIdx ?? 0) + 1;
    if (nextIdx < data.passages.length) {
      setSelectedIdx(nextIdx);
    } else {
      setSelectedIdx(null); // back to selection
    }
  }

  const selectedPassage = selectedIdx !== null ? data?.passages[selectedIdx] : null;

  return (
    <div className="space-y-6 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Training</h1>
          <p className="text-slate-500 mt-1 text-sm">
            ディクテーション（聞いて書く）とシャドーイング（聞いて話す）で英語力を鍛えましょう
          </p>
        </div>
        <Button onClick={generate} disabled={loading}>
          {loading ? 'Generating...' : data ? 'Regenerate' : 'Generate'}
        </Button>
      </div>

      {loading && (
        <div className="space-y-3">
          <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-500">
            生成に数十秒かかることがあります。このままお待ちください。
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {data && !selectedPassage && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">練習するセンテンスを選択してください:</p>
          {data.passages.map((passage, i) => (
            <button
              key={i}
              onClick={() => setSelectedIdx(i)}
              className="w-full text-left bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:border-blue-300 hover:shadow-md transition-all space-y-1"
            >
              <Badge variant="secondary" className="text-xs">{passage.domain}</Badge>
              <p className="text-sm text-slate-700 line-clamp-2">{passage.sentence}</p>
            </button>
          ))}
        </div>
      )}

      {selectedPassage && (
        <div className="space-y-4">
          {/* Back button */}
          <button
            onClick={() => setSelectedIdx(null)}
            className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
          >
            &larr; センテンス選択に戻る
          </button>

          {/* Tab switcher */}
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1 w-fit">
            <button
              onClick={() => setTab('dictation')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                tab === 'dictation'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Dictation
            </button>
            <button
              onClick={() => setTab('shadowing')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                tab === 'shadowing'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Shadowing
            </button>
          </div>

          {/* Domain badge */}
          <Badge variant="secondary" className="text-xs">{selectedPassage.domain}</Badge>

          {/* Mode content */}
          {tab === 'dictation' ? (
            <DictationMode
              key={`dictation-${selectedIdx}`}
              sentence={selectedPassage.sentence}
              onNext={handleNext}
            />
          ) : (
            <ShadowingMode
              key={`shadowing-${selectedIdx}`}
              sentence={selectedPassage.sentence}
              onNext={handleNext}
            />
          )}
        </div>
      )}

      {!data && !loading && !error && (
        <div className="text-center py-16 text-slate-400">
          <p>「Generate」をクリックすると、蓄積されたフレーズを使った</p>
          <p>3つのセンテンスが生成されます。</p>
          <p className="mt-2 text-xs">Dictation: テキスト非表示で聞き取り練習</p>
          <p className="text-xs">Shadowing: テキストを見ながら音声に合わせて発話</p>
        </div>
      )}
    </div>
  );
}
