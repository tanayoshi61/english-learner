'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Phrase, SRSRating } from '@/types';

interface FlashCardProps {
  phrase: Phrase;
  onRate: (rating: SRSRating) => void;
}

const registerColors: Record<string, string> = {
  formal: 'bg-blue-100 text-blue-800',
  neutral: 'bg-green-100 text-green-800',
  casual: 'bg-orange-100 text-orange-800',
};

const ratingConfig: { rating: SRSRating; label: string; className: string }[] = [
  { rating: 'again', label: 'Again', className: 'bg-red-500 hover:bg-red-600 text-white' },
  { rating: 'hard', label: 'Hard', className: 'bg-orange-500 hover:bg-orange-600 text-white' },
  { rating: 'good', label: 'Good', className: 'bg-green-500 hover:bg-green-600 text-white' },
  { rating: 'easy', label: 'Easy', className: 'bg-blue-500 hover:bg-blue-600 text-white' },
];

export default function FlashCard({ phrase, onRate }: FlashCardProps) {
  const [flipped, setFlipped] = useState(false);

  function handleFlip() {
    setFlipped((f) => !f);
  }

  function handleRate(rating: SRSRating) {
    setFlipped(false);
    onRate(rating);
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="relative cursor-pointer w-full text-left"
        style={{ perspective: '1000px' }}
        onClick={handleFlip}
        aria-label={flipped ? '表面に戻す' : 'カードをめくって答えを確認'}
      >
        <div
          className="relative w-full motion-safe:transition-transform motion-safe:duration-500 motion-reduce:transition-none"
          style={{
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            minHeight: '280px',
          }}
        >
          {/* Front */}
          <div
            className="absolute inset-0 bg-white rounded-xl border border-slate-200 shadow-md p-8 flex flex-col items-center justify-center text-center"
            style={{ backfaceVisibility: 'hidden' }}
          >
            <p className="text-3xl font-bold text-slate-900 mb-3">{phrase.japanese}</p>
            {phrase.context && (
              <p className="text-sm text-slate-500 mb-4">{phrase.context}</p>
            )}
            {phrase.category && (
              <Badge variant="secondary">{phrase.category}</Badge>
            )}
            <p className="mt-6 text-xs text-slate-400">クリックして答えを確認</p>
          </div>

          {/* Back */}
          <div
            className="absolute inset-0 bg-slate-800 rounded-xl border border-slate-700 shadow-md p-8 flex flex-col justify-center"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <p className="text-lg font-bold text-white mb-1">{phrase.japanese}</p>
            {phrase.category && (
              <Badge className="mb-4 w-fit" variant="outline">{phrase.category}</Badge>
            )}
            <div className="space-y-3">
              {(phrase.translations ?? []).map((t, i) => (
                <div key={i} className="border-l-2 border-slate-500 pl-3 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-white">{t.english}</span>
                    {t.pronunciation && (
                      <span className="text-xs text-slate-400 font-mono">{t.pronunciation}</span>
                    )}
                    <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${registerColors[t.register]}`}>
                      {t.register}
                    </span>
                  </div>
                  {t.usage_note && (
                    <p className="text-xs text-slate-400">{t.usage_note}</p>
                  )}
                  {t.example_sentence && (
                    <p className="text-xs text-slate-300 italic">&ldquo;{t.example_sentence}&rdquo;</p>
                  )}
                  {t.paraphrases && t.paraphrases.length > 0 && (
                    <div className="mt-1 space-y-0.5">
                      {t.paraphrases.map((p, pi) => (
                        <div key={pi} className="flex items-center gap-1.5 text-xs text-slate-400">
                          <span className="text-slate-500">↳</span>
                          <span className="text-slate-300">{p.english}</span>
                          {p.pronunciation && <span className="font-mono text-slate-500">{p.pronunciation}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </button>

      {flipped && (
        <div className="space-y-2">
          <div className="flex gap-2 justify-center">
            {ratingConfig.map(({ rating, label, className }) => (
              <Button
                key={rating}
                className={`flex-1 max-w-[100px] ${className}`}
                onClick={() => handleRate(rating)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-400 hover:text-slate-600 text-xs"
              onClick={() => handleRate('retire')}
            >
              もう出さない（習得済み）
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
