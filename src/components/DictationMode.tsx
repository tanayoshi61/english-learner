'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import TTSPlayer from '@/components/TTSPlayer';
import TextDiff, { computeDiff } from '@/components/TextDiff';
import RadarChart from '@/components/RadarChart';
import type { DictationEvaluation, DiffWord } from '@/types';

interface DictationModeProps {
  sentence: string;
  onNext?: () => void;
}

type Phase = 'listen' | 'input' | 'result';

export default function DictationMode({ sentence, onNext }: DictationModeProps) {
  const [phase, setPhase] = useState<Phase>('listen');
  const [userText, setUserText] = useState('');
  const [diff, setDiff] = useState<DiffWord[]>([]);
  const [evaluation, setEvaluation] = useState<DictationEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');

  function handlePlayEnd() {
    if (phase === 'listen') setPhase('input');
  }

  async function handleSubmit() {
    if (!userText.trim()) return;
    setError('');
    setEvaluating(true);

    const diffResult = computeDiff(sentence, userText);
    setDiff(diffResult);
    setPhase('result');

    try {
      const res = await fetch('/api/evaluate-dictation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSentence: sentence, userTypedText: userText }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? res.statusText);
      }
      setEvaluation(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setEvaluating(false);
    }
  }

  function handleRetry() {
    setPhase('listen');
    setUserText('');
    setDiff([]);
    setEvaluation(null);
    setError('');
  }

  return (
    <div className="space-y-4">
      {/* TTS Player — text is hidden during dictation */}
      <div className="bg-slate-50 rounded-lg p-4 space-y-2">
        <p className="text-xs text-slate-500">音声を聞いて、聞き取った内容を入力してください</p>
        <TTSPlayer text={sentence} onPlayEnd={handlePlayEnd} />
      </div>

      {/* Text input area */}
      {(phase === 'input' || phase === 'result') && (
        <div className="space-y-2">
          <textarea
            value={userText}
            onChange={(e) => setUserText(e.target.value)}
            disabled={phase === 'result'}
            placeholder="聞き取った英文を入力..."
            className="w-full min-h-[100px] p-3 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-600"
          />
          {phase === 'input' && (
            <Button onClick={handleSubmit} disabled={!userText.trim() || evaluating}>
              {evaluating ? '評価中...' : '提出する'}
            </Button>
          )}
        </div>
      )}

      {/* Result phase */}
      {phase === 'result' && (
        <div className="space-y-4">
          {/* Original text reveal */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-xs text-blue-600 mb-1 font-medium">原文:</p>
            <p className="text-sm text-blue-900 leading-relaxed">{sentence}</p>
          </div>

          {/* Diff visualization */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
            <p className="text-xs text-slate-500 font-medium">差分比較:</p>
            <TextDiff diffWords={diff} />
            <div className="flex gap-3 mt-2 text-[10px] text-slate-400">
              <span><span className="inline-block w-3 h-3 bg-green-100 rounded mr-1 align-middle" />正解</span>
              <span><span className="inline-block w-3 h-3 bg-red-100 rounded mr-1 align-middle" />欠落</span>
              <span><span className="inline-block w-3 h-3 bg-yellow-100 rounded mr-1 align-middle" />誤り</span>
              <span><span className="inline-block w-3 h-3 bg-slate-100 rounded mr-1 align-middle" />余分</span>
            </div>
          </div>

          {/* AI Evaluation */}
          {evaluating && (
            <p className="text-sm text-slate-500 animate-pulse">AI評価中...</p>
          )}

          {evaluation && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-blue-600">
                  {evaluation.overall_score.toFixed(1)}
                </span>
                <span className="text-sm text-slate-500">/ 9.0</span>
                <span className="text-sm text-slate-400 ml-2">
                  正解率: {evaluation.accuracy_score}%
                </span>
              </div>

              <RadarChart
                labels={['LC', 'VR', 'GA']}
                values={[
                  evaluation.listening_comprehension,
                  evaluation.vocabulary_recognition,
                  evaluation.grammar_accuracy,
                ]}
                maxValue={9}
                size={200}
              />

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div>
                  <p className="font-medium text-slate-700">{evaluation.listening_comprehension.toFixed(1)}</p>
                  <p className="text-slate-400">聴解力</p>
                </div>
                <div>
                  <p className="font-medium text-slate-700">{evaluation.vocabulary_recognition.toFixed(1)}</p>
                  <p className="text-slate-400">語彙認識</p>
                </div>
                <div>
                  <p className="font-medium text-slate-700">{evaluation.grammar_accuracy.toFixed(1)}</p>
                  <p className="text-slate-400">文法</p>
                </div>
              </div>

              {/* Mishearing patterns */}
              {evaluation.mishearing_patterns.length > 0 && (
                <div className="border-t border-slate-100 pt-2 space-y-1">
                  <p className="text-xs text-slate-500 font-medium">聞き間違いパターン:</p>
                  {evaluation.mishearing_patterns.map((mp, i) => (
                    <div key={i} className="text-xs bg-slate-50 rounded p-2">
                      <span className="text-red-600">{mp.heard}</span>
                      <span className="text-slate-400 mx-1">&rarr;</span>
                      <span className="text-green-600">{mp.actual}</span>
                      <p className="text-slate-500 mt-0.5">{mp.explanation}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-100 pt-2">
                <p className="text-sm text-slate-700">{evaluation.feedback}</p>
              </div>
              <div className="border-t border-slate-100 pt-2">
                <p className="text-xs text-slate-500 mb-1 font-medium">改善ポイント:</p>
                <p className="text-sm text-slate-700">{evaluation.improvements}</p>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-500">{error}</p>}

          {/* Actions */}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleRetry}>
              もう一度
            </Button>
            {onNext && (
              <Button size="sm" onClick={onNext}>
                次のセンテンス
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
