'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import RadarChart from '@/components/RadarChart';
import SpeechRecorder from '@/components/SpeechRecorder';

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

  // Restore practice data from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setPractice(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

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
        const newData = await res.json();
        setPractice(newData);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newData));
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

      {/* Speaking evaluation radar chart */}
      {evalStats ? (
        <div className="bg-white rounded-lg border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-slate-500">Speaking Score（IELTS基準）</h2>
            <span className="text-xs text-slate-400">{evalStats.count} 回の評価平均</span>
          </div>
          <div className="flex items-center justify-center gap-8">
            <RadarChart
              labels={['Fluency', 'Lexical', 'Grammar', 'Pronunciation']}
              values={[
                evalStats.avgFluencyCoherence,
                evalStats.avgLexicalResource,
                evalStats.avgGrammaticalRange,
                evalStats.avgPronunciation,
              ]}
              maxValue={9}
              size={220}
            />
            <div className="text-center">
              <p className="text-xs text-slate-400 mb-1">Overall Band</p>
              <span className="text-4xl font-bold text-blue-600">{evalStats.avgOverall.toFixed(1)}</span>
              <span className="text-sm text-slate-400 ml-1">/ 9.0</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 p-5 text-center text-slate-400 text-sm">
          <p>音読評価を行うとスコアがここに表示されます</p>
        </div>
      )}

      {/* Stats row */}
      <div className="flex items-center gap-6 bg-white rounded-lg border border-slate-200 px-5 py-3">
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
