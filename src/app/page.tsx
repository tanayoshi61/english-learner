'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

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

export default function DashboardPage() {
  const [dueCount, setDueCount] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [practice, setPractice] = useState<PracticeData | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [reviewRes, phrasesRes] = await Promise.all([
          fetch('/api/review'),
          fetch('/api/phrases'),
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

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">今日の復習</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-slate-900">
              {loading ? '...' : (dueCount ?? 0)}
            </p>
            <p className="text-xs text-slate-400 mt-1">件</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">総フレーズ数</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-slate-900">
              {loading ? '...' : (totalCount ?? 0)}
            </p>
            <p className="text-xs text-slate-400 mt-1">件</p>
          </CardContent>
        </Card>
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
          <h2 className="text-base font-semibold text-slate-800">音読プラクティス</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={generatePractice}
            disabled={generating || (totalCount !== null && totalCount === 0)}
          >
            {generating ? '生成中...' : practice ? '再生成' : '文章を生成'}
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
                <p>フレーズをインポートすると音読用の会話文を生成できます</p>
                <Link href="/import" className="text-slate-600 underline text-sm mt-2 block">
                  テキストをインポートする
                </Link>
              </>
            ) : (
              <p>「文章を生成」で蓄積フレーズを使った音読文を作成</p>
            )}
          </div>
        )}

        {practice && !generating && (
          <div className="space-y-3">
            {practice.passages.map((passage, i) => (
              <div key={i} className="bg-white rounded-lg border border-slate-200 p-4">
                <Badge variant="secondary" className="text-xs mb-2">{passage.domain}</Badge>
                <p className="text-slate-900 leading-relaxed text-sm">{passage.sentence}</p>
                {passage.translation && (
                  <p className="text-slate-500 leading-relaxed text-xs mt-1">{passage.translation}</p>
                )}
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
