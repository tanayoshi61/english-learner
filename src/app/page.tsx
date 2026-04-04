'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import RadarChart from '@/components/RadarChart';
import SpeechRecorder from '@/components/SpeechRecorder';
import dynamic from 'next/dynamic';
const DictationMode = dynamic(() => import('@/components/DictationMode'));
const ShadowingMode = dynamic(() => import('@/components/ShadowingMode'));
import TTSPlayer from '@/components/TTSPlayer';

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

type TrainingMode = 'read-aloud' | 'dictation' | 'shadowing';

export default function DashboardPage() {
  const [dueCount, setDueCount] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [evalStats, setEvalStats] = useState<EvalStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashError, setDashError] = useState<string | null>(null);
  const [practice, setPractice] = useState<PracticeData | null>(null);
  const [generating, setGenerating] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [mode, setMode] = useState<TrainingMode>('read-aloud');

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
          fetch('/api/phrases?countOnly=true'),
          fetch('/api/evaluate'),
        ]);
        if (reviewRes.ok) {
          const reviewData = await reviewRes.json();
          setDueCount(Array.isArray(reviewData) ? reviewData.length : 0);
        }
        if (phrasesRes.ok) {
          const phrasesData = await phrasesRes.json();
          setTotalCount(phrasesData.count ?? 0);
        }
        if (evalRes.ok) {
          const evalData = await evalRes.json();
          if (evalData.stats && evalData.stats.count > 0) {
            setEvalStats(evalData.stats);
          }
        }
      } catch (e) {
        setDashError('データの取得に失敗しました');
        console.error('Dashboard fetch error:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  async function generatePractice() {
    setGenerating(true);
    setSelectedIdx(null);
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

  function handleNext() {
    if (!practice) return;
    const nextIdx = (selectedIdx ?? 0) + 1;
    if (nextIdx < practice.passages.length) {
      setSelectedIdx(nextIdx);
    } else {
      setSelectedIdx(null);
    }
  }

  const selectedPassage = selectedIdx !== null ? practice?.passages[selectedIdx] : null;

  return (
    <div className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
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

      {/* Practice + Training section */}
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

        {/* Passage list — select one to train */}
        {practice && !generating && !selectedPassage && (
          <div className="space-y-3">
            {practice.passages.map((passage, i) => (
              <button
                key={i}
                onClick={() => { setSelectedIdx(i); setMode('read-aloud'); }}
                className="w-full text-left bg-white rounded-lg border border-slate-200 p-4 hover:border-blue-300 hover:shadow-md transition-all space-y-1"
              >
                <Badge variant="secondary" className="text-xs">{passage.domain}</Badge>
                <p className="text-sm text-slate-900 leading-relaxed">{passage.sentence}</p>
                {passage.translation && (
                  <p className="text-xs text-slate-500">{passage.translation}</p>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Selected passage — training area */}
        {selectedPassage && (
          <div className="space-y-4">
            <button
              onClick={() => setSelectedIdx(null)}
              className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
            >
              &larr; センテンス選択に戻る
            </button>

            <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
              <Badge variant="secondary" className="text-xs">{selectedPassage.domain}</Badge>

              {/* Mode tabs */}
              <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
                {([
                  { key: 'read-aloud' as const, label: 'Read Aloud' },
                  { key: 'dictation' as const, label: 'Dictation' },
                  { key: 'shadowing' as const, label: 'Shadowing' },
                ] as const).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setMode(tab.key)}
                    className={`flex-1 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      mode === tab.key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Read Aloud mode */}
              {mode === 'read-aloud' && (
                <div className="space-y-3">
                  <p className="text-slate-900 leading-relaxed text-base">{selectedPassage.sentence}</p>
                  {selectedPassage.translation && (
                    <p className="text-slate-500 leading-relaxed text-sm">{selectedPassage.translation}</p>
                  )}
                  {selectedPassage.tips && (
                    <p className="text-xs text-slate-500 border-t border-slate-100 pt-2">{selectedPassage.tips}</p>
                  )}
                  <div className="border-t border-slate-100 pt-2">
                    <TTSPlayer text={selectedPassage.sentence} />
                  </div>
                  <div className="border-t border-slate-100 pt-3">
                    <SpeechRecorder targetSentence={selectedPassage.sentence} />
                  </div>
                </div>
              )}

              {/* Dictation mode */}
              {mode === 'dictation' && (
                <DictationMode
                  key={`dictation-${selectedIdx}`}
                  sentence={selectedPassage.sentence}
                  onNext={handleNext}
                />
              )}

              {/* Shadowing mode */}
              {mode === 'shadowing' && (
                <ShadowingMode
                  key={`shadowing-${selectedIdx}`}
                  sentence={selectedPassage.sentence}
                  onNext={handleNext}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
