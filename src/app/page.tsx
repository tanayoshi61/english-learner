'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import RadarChart from '@/components/RadarChart';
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

interface EvalStats {
  count: number;
  avgFluencyCoherence: number;
  avgLexicalResource: number;
  avgGrammaticalRange: number;
  avgPronunciation: number;
  avgOverall: number;
}

export default function DashboardPage() {
  const [dueCount, setDueCount] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [evalStats, setEvalStats] = useState<EvalStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [practice, setPractice] = useState<PracticeData | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [reviewRes, phrasesRes, evalRes] = await Promise.all([
          fetch('/api/review'),
          fetch('/api/phrases'),
          fetch('/api/evaluate'),
        ]);
        if (reviewRes.ok) {
          const reviewData = await reviewRes.json();
          setDueCount(Array.isArray(reviewData) ? reviewData.length : 0);
        }
        if (phrasesRes.ok) {
          const phrasesData = await phrasesRes.json();
          const phrases = Array.isArray(phrasesData) ? phrasesData : phrasesData.phrases ?? [];
          setTotalCount(phrases.length);
        }
        if (evalRes.ok) {
          const evalData = await evalRes.json();
          if (evalData.stats && evalData.stats.count > 0) {
            setEvalStats(evalData.stats);
          }
        }
      } catch {
        // silently ignore
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  async function generatePractice() {
    setGenerating(true);
    try {
      const res = await fetch('/api/practice', { method: 'POST' });
      if (res.ok) {
        setPractice(await res.json());
      }
    } catch {
      // ignore
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ダッシュボード</h1>
        <p className="text-slate-500 mt-1 text-sm">会議の文字起こしから英語表現を学びましょう</p>
      </div>

      <div className="flex gap-4 items-stretch">
        {/* Stats */}
        <div className="flex items-center gap-6 bg-white rounded-lg border border-slate-200 px-5 py-3 shrink-0">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900">{loading ? '...' : (dueCount ?? 0)}</span>
            <span className="text-xs text-slate-400">件の復習</span>
          </div>
          <div className="w-px h-6 bg-slate-200" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900">{loading ? '...' : (totalCount ?? 0)}</span>
            <span className="text-xs text-slate-400">フレーズ</span>
          </div>
        </div>

        {/* Radar chart */}
        {evalStats && (
          <div className="flex-1 bg-white rounded-lg border border-slate-200 px-4 py-3 flex items-center gap-4">
            <RadarChart
              labels={['FC', 'LR', 'GRA', 'P']}
              values={[
                evalStats.avgFluencyCoherence,
                evalStats.avgLexicalResource,
                evalStats.avgGrammaticalRange,
                evalStats.avgPronunciation,
              ]}
              maxValue={9}
              size={160}
            />
            <div>
              <p className="text-xs text-slate-400 mb-1">IELTS Speaking</p>
              <span className="text-2xl font-bold text-blue-600">{evalStats.avgOverall.toFixed(1)}</span>
              <span className="text-sm text-slate-400 ml-1">/ 9.0</span>
              <p className="text-xs text-slate-400 mt-1">{evalStats.count} 回の評価</p>
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <Link href="/cards" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90">
          復習を始める
        </Link>
        <Link href="/import" className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent hover:text-accent-foreground">
          テキストをインポート
        </Link>
      </div>

      {/* Practice dialogue section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-800">Today&apos;s Sentence</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={generatePractice}
            disabled={generating || (totalCount !== null && totalCount === 0)}
          >
            {generating ? 'Generating...' : practice ? 'Regenerate' : 'Generate'}
          </Button>
        </div>

        {generating && (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        )}

        {!practice && !generating && (
          <div className="text-center py-8 text-slate-400 bg-white rounded-lg border border-slate-200">
            {totalCount === 0 ? (
              <>
                <p>フレーズをインポートするとセンテンスを生成できます</p>
                <Link href="/import" className="text-slate-600 underline text-sm mt-2 block">
                  テキストをインポートする
                </Link>
              </>
            ) : (
              <p>「Generate」で蓄積フレーズを使ったセンテンスを生成</p>
            )}
          </div>
        )}

        {practice && !generating && (
          <div className="space-y-3">
            {practice.passages.map((passage, i) => (
              <div key={i} className="bg-white rounded-lg border border-slate-200 p-4 space-y-2">
                <Badge variant="secondary" className="text-xs">{passage.domain}</Badge>
                <p className="text-slate-900 leading-relaxed text-sm">{passage.sentence}</p>
                {passage.translation && (
                  <p className="text-slate-500 leading-relaxed text-xs">{passage.translation}</p>
                )}
                <div className="border-t border-slate-100 pt-2">
                  <SpeechRecorder targetSentence={passage.sentence} />
                </div>
              </div>
            ))}

            <div className="text-right">
              <Link href="/practice" className="text-xs text-slate-500 hover:text-slate-700 underline">
                詳細を見る
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
