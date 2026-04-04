'use client';

import { useCallback, useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import PhraseList from '@/components/PhraseList';
import type { Phrase } from '@/types';

const CATEGORIES = ['all', 'business', 'discussion', 'proposal', 'report', 'decision'];

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function BrowsePage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [phrases, setPhrases] = useState<Phrase[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const fetchPhrases = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (category !== 'all') params.set('category', category);
      const query = params.toString();
      const res = await fetch(`/api/phrases${query ? `?${query}` : ''}`);
      if (res.ok) {
        const data = await res.json();
        setPhrases(Array.isArray(data) ? data : data.phrases ?? []);
      }
    } catch (e) {
      setFetchError('フレーズの取得に失敗しました');
      console.error('Fetch phrases error:', e);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category]);

  useEffect(() => {
    fetchPhrases();
  }, [fetchPhrases]);

  async function handleDelete(id: number) {
    try {
      const res = await fetch(`/api/phrases/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setPhrases((prev) => prev.filter((p) => p.id !== id));
      } else {
        alert('削除に失敗しました');
      }
    } catch (e) {
      setFetchError('削除に失敗しました');
      console.error('Delete phrase error:', e);
    }
  }

  return (
    <div className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">フレーズ一覧</h1>
        <p className="text-slate-500 mt-1 text-sm">
          保存済みの英語フレーズを検索・閲覧できます
        </p>
      </div>

      {fetchError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm flex justify-between items-start">
          <span>{fetchError}</span>
          <button type="button" onClick={() => setFetchError(null)} className="text-red-400 hover:text-red-600 ml-2 shrink-0">✕</button>
        </div>
      )}

      <div className="flex gap-3 flex-col sm:flex-row">
        <Input
          type="search"
          placeholder="日本語・英語で検索..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-xs"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'all' ? 'すべてのカテゴリ' : cat}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {loading ? '読み込み中...' : `${phrases.length} 件`}
        </p>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : (
        <PhraseList phrases={phrases} onDelete={handleDelete} />
      )}
    </div>
  );
}
