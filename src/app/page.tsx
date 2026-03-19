'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Phrase } from '@/types';

export default function DashboardPage() {
  const [dueCount, setDueCount] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [recentPhrases, setRecentPhrases] = useState<Phrase[]>([]);
  const [loading, setLoading] = useState(true);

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
          const phrases: Phrase[] = Array.isArray(phrasesData) ? phrasesData : phrasesData.phrases ?? [];
          setTotalCount(phrases.length);
          setRecentPhrases(phrases.slice(0, 5));
        }
      } catch {
        // silently ignore fetch errors on dashboard
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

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

      <div>
        <h2 className="text-base font-semibold text-slate-800 mb-3">最近のフレーズ</h2>
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : recentPhrases.length === 0 ? (
          <div className="text-center py-8 text-slate-400">
            <p>まだフレーズがありません</p>
            <Link href="/import" className="text-slate-600 underline text-sm mt-2 block">
              テキストをインポートする
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white overflow-hidden">
            {recentPhrases.map((phrase) => (
              <div key={phrase.id} className="flex items-center gap-3 px-4 py-3">
                <p className="flex-1 font-medium text-slate-900">{phrase.japanese}</p>
                {phrase.frequency > 1 && (
                  <Badge variant="outline" className="text-xs shrink-0 font-mono">x{phrase.frequency}</Badge>
                )}
                {phrase.category && (
                  <Badge variant="secondary" className="text-xs shrink-0">{phrase.category}</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
