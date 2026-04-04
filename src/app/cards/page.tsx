'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import FlashCard from '@/components/FlashCard';
import type { Phrase, SRSRating } from '@/types';

export default function CardsPage() {
  const [cards, setCards] = useState<Phrase[]>([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reviewed, setReviewed] = useState(0);
  const [done, setDone] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchCards() {
      try {
        const res = await fetch('/api/review');
        if (res.ok) {
          const data = await res.json();
          setCards(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        setFetchError('カードの取得に失敗しました');
        console.error('Fetch cards error:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchCards();
  }, []);

  const handleRate = useCallback(async (rating: SRSRating) => {
    const phrase = cards[current];
    if (!phrase) return;

    try {
      await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phraseId: phrase.id, rating }),
      });
    } catch {
      // ignore rate errors, still advance
    }

    const nextReviewed = reviewed + 1;
    setReviewed(nextReviewed);

    if (current + 1 >= cards.length) {
      setDone(true);
    } else {
      setCurrent((c) => c + 1);
    }
  }, [cards, current, reviewed]);

  if (loading) {
    return (
      <div className="py-6 space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">フラッシュカード</h1>
        <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="py-6 space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">フラッシュカード</h1>
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">{fetchError}</div>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="py-12 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">フラッシュカード</h1>
        <p className="text-slate-500">今日の復習カードはありません</p>
        <Link href="/import" className="text-slate-700 underline text-sm">
          テキストをインポートして新しいフレーズを追加する
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-4xl">完了</p>
        <p className="text-xl font-bold text-slate-900">お疲れさまでした！</p>
        <p className="text-slate-500">{reviewed} 枚のカードを復習しました</p>
        <div className="flex gap-3 justify-center">
          <Link
            href="/"
            className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700"
          >
            ダッシュボードへ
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

  const progress = Math.round((current / cards.length) * 100);

  return (
    <div className="space-y-6 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">フラッシュカード</h1>
        <span className="text-sm text-slate-500">{current + 1} / {cards.length}</span>
      </div>

      <div className="w-full bg-slate-200 rounded-full h-1.5">
        <div
          className="bg-slate-600 h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <FlashCard phrase={cards[current]} onRate={handleRate} />
    </div>
  );
}
