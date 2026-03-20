'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Phrase } from '@/types';

interface PhraseListProps {
  phrases: Phrase[];
  onDelete?: (id: number) => void;
}

const registerColors: Record<string, string> = {
  formal: 'bg-blue-100 text-blue-800',
  neutral: 'bg-green-100 text-green-800',
  casual: 'bg-orange-100 text-orange-800',
};

export default function PhraseList({ phrases, onDelete }: PhraseListProps) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  function toggleExpand(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleDelete(e: React.MouseEvent, id: number) {
    e.stopPropagation();
    if (confirm('このフレーズを削除しますか？')) {
      onDelete?.(id);
    }
  }

  if (phrases.length === 0) {
    return (
      <p className="text-center text-slate-500 py-8">フレーズがありません</p>
    );
  }

  return (
    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white overflow-hidden">
      {phrases.map((phrase) => {
        const isExpanded = expanded.has(phrase.id);
        const nextReview = phrase.review?.next_review;
        const translationCount = phrase.translations?.length ?? 0;

        return (
          <div key={phrase.id}>
            <div
              className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors"
              onClick={() => toggleExpand(phrase.id)}
            >
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 text-lg truncate">{phrase.japanese}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {phrase.frequency > 1 && (
                  <Badge variant="outline" className="text-xs font-mono">
                    x{phrase.frequency}
                  </Badge>
                )}
                <span className="text-xs text-slate-400">{translationCount} translations</span>
                {phrase.category && (
                  <Badge variant="secondary" className="text-xs">{phrase.category}</Badge>
                )}
                {nextReview && (
                  <span className="text-xs text-slate-400 hidden sm:block">
                    次回: {new Date(nextReview).toLocaleDateString('ja-JP')}
                  </span>
                )}
                {onDelete && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-400 hover:text-red-500 h-7 px-2"
                    onClick={(e) => handleDelete(e, phrase.id)}
                  >
                    削除
                  </Button>
                )}
                <span className="text-slate-400 text-xs">{isExpanded ? '▲' : '▼'}</span>
              </div>
            </div>

            {isExpanded && phrase.translations && phrase.translations.length > 0 && (
              <div className="px-4 pb-4 bg-slate-50 space-y-2">
                {phrase.context && (
                  <p className="text-sm text-slate-500 pt-2">{phrase.context}</p>
                )}
                {phrase.translations.map((t) => (
                  <div key={t.id} className="border-l-2 border-slate-300 pl-3 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-slate-800">{t.english}</span>
                      {t.pronunciation && (
                        <span className="text-xs text-slate-500 font-mono">{t.pronunciation}</span>
                      )}
                      <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${registerColors[t.register]}`}>
                        {t.register}
                      </span>
                    </div>
                    {t.usage_note && (
                      <p className="text-xs text-slate-500">{t.usage_note}</p>
                    )}
                    {t.example_sentence && (
                      <p className="text-xs text-slate-600 italic">&ldquo;{t.example_sentence}&rdquo;</p>
                    )}
                    {t.paraphrases && t.paraphrases.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {t.paraphrases.map((p) => (
                          <div key={p.id} className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span className="text-slate-300">↳</span>
                            <span className="text-slate-700">{p.english}</span>
                            {p.pronunciation && <span className="font-mono text-slate-400">{p.pronunciation}</span>}
                            {p.nuance && <span className="text-slate-400">— {p.nuance}</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
