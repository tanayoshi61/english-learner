'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { ExtractionResult } from '@/types';

interface ExtractionResultProps {
  results: ExtractionResult[];
  onSave: (selected: ExtractionResult[]) => void;
  isSaving: boolean;
}

const registerColors: Record<string, string> = {
  formal: 'bg-blue-100 text-blue-800',
  neutral: 'bg-green-100 text-green-800',
  casual: 'bg-orange-100 text-orange-800',
};

export default function ExtractionResultComponent({ results, onSave, isSaving }: ExtractionResultProps) {
  const [selected, setSelected] = useState<Set<number>>(new Set(results.map((_, i) => i)));

  function toggleAll() {
    if (selected.size === results.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(results.map((_, i) => i)));
    }
  }

  function toggle(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  function handleSave() {
    const selectedResults = results.filter((_, i) => selected.has(i));
    onSave(selectedResults);
  }

  const allSelected = selected.size === results.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          {results.length} 件のフレーズが見つかりました
        </p>
        <Button variant="outline" size="sm" onClick={toggleAll}>
          {allSelected ? 'すべて解除' : 'すべて選択'}
        </Button>
      </div>

      <div className="space-y-3">
        {results.map((result, index) => (
          <Card
            key={index}
            className={`cursor-pointer transition-all ${
              selected.has(index) ? 'ring-2 ring-slate-400' : 'opacity-60'
            }`}
            onClick={() => toggle(index)}
          >
            <CardHeader className="pb-2">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selected.has(index)}
                  onChange={() => toggle(index)}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-lg font-bold text-slate-900">{result.japanese}</p>
                  <p className="text-sm text-slate-500 mt-0.5">{result.context}</p>
                </div>
                <Badge variant="secondary">{result.category}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 pl-7">
                {result.translations.map((t, ti) => (
                  <div key={ti} className="border-l-2 border-slate-200 pl-3 space-y-0.5">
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
                        {t.paraphrases.map((p, pi) => (
                          <div key={pi} className="flex items-center gap-1.5 text-xs text-slate-500">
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
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="sticky bottom-4 bg-white border border-slate-200 rounded-lg shadow-lg p-4 flex items-center justify-between">
        <span className="text-sm text-slate-600">
          {selected.size} 件を選択中
        </span>
        <Button onClick={handleSave} disabled={isSaving || selected.size === 0}>
          {isSaving ? '保存中...' : `${selected.size} 件を保存`}
        </Button>
      </div>
    </div>
  );
}
