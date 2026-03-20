'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import RadarChart from '@/components/RadarChart';
import DrillCard from '@/components/DrillCard';
import type { Drill, Evaluation } from '@/types';

interface SpeechRecorderProps {
  targetSentence: string;
}

export default function SpeechRecorder({ targetSentence }: SpeechRecorderProps) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [drills, setDrills] = useState<Drill[]>([]);
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript + ' ';
        } else {
          interimText += result[0].transcript;
        }
      }
      setTranscript(finalText.trim());
      setInterim(interimText);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error !== 'aborted') {
        setError(`音声認識エラー: ${event.error}`);
      }
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setTranscript('');
    setInterim('');
    setEvaluation(null);
    setDrills([]);
    setError('');
    try {
      recognitionRef.current.start();
      setListening(true);
    } catch {
      // already started
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setListening(false);
  }, []);

  async function evaluate() {
    const fullTranscript = (transcript + (interim ? ' ' + interim : '')).trim();
    if (!fullTranscript) return;
    setEvaluating(true);
    setError('');
    try {
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSentence, userTranscript: fullTranscript }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? res.statusText);
      }
      const data = await res.json();
      setEvaluation(data);
      setDrills(data.drills ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setEvaluating(false);
    }
  }

  if (!supported) {
    return (
      <p className="text-xs text-slate-400">
        このブラウザは音声認識に対応していません（Chrome推奨）
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex items-center gap-2">
        {!listening ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startListening}
            disabled={evaluating}
          >
            録音開始
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            className="bg-red-500 hover:bg-red-600 text-white"
            onClick={stopListening}
          >
            <span className="inline-block w-2 h-2 bg-white rounded-full animate-pulse mr-1.5" />
            録音停止
          </Button>
        )}
        {(transcript || interim) && !listening && (
          <Button
            type="button"
            size="sm"
            onClick={evaluate}
            disabled={evaluating}
          >
            {evaluating ? '評価中...' : '評価する'}
          </Button>
        )}
      </div>

      {/* Transcript */}
      {(transcript || interim) && (
        <div className="bg-slate-50 rounded-md p-3">
          <p className="text-xs text-slate-500 mb-1">あなたの発話:</p>
          <p className="text-sm text-slate-800">
            {transcript}
            {interim && <span className="text-slate-400">{transcript ? ' ' : ''}{interim}</span>}
          </p>
        </div>
      )}

      {listening && !transcript && !interim && (
        <p className="text-sm text-slate-500 animate-pulse">聞き取り中...文章を読み上げてください</p>
      )}

      {error && (
        <p className="text-xs text-red-500">{error}</p>
      )}

      {/* Evaluation result */}
      {evaluation && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-blue-600">
              {evaluation.overall_score.toFixed(1)}
            </span>
            <span className="text-sm text-slate-500">/ 9.0 (IELTS Band)</span>
          </div>

          <RadarChart
            labels={['FC', 'LR', 'GRA', 'P']}
            values={[
              evaluation.fluency_coherence,
              evaluation.lexical_resource,
              evaluation.grammatical_range,
              evaluation.pronunciation,
            ]}
            maxValue={9}
            size={200}
          />

          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div>
              <p className="font-medium text-slate-700">{evaluation.fluency_coherence.toFixed(1)}</p>
              <p className="text-slate-400">流暢さ</p>
            </div>
            <div>
              <p className="font-medium text-slate-700">{evaluation.lexical_resource.toFixed(1)}</p>
              <p className="text-slate-400">語彙力</p>
            </div>
            <div>
              <p className="font-medium text-slate-700">{evaluation.grammatical_range.toFixed(1)}</p>
              <p className="text-slate-400">文法</p>
            </div>
            <div>
              <p className="font-medium text-slate-700">{evaluation.pronunciation.toFixed(1)}</p>
              <p className="text-slate-400">発音</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-2">
            <p className="text-sm text-slate-700">{evaluation.feedback}</p>
          </div>
          <div className="border-t border-slate-100 pt-2">
            <p className="text-xs text-slate-500 mb-1 font-medium">改善ポイント:</p>
            <p className="text-sm text-slate-700">{evaluation.improvements}</p>
          </div>

          {/* Pronunciation drills */}
          {drills.length > 0 && (
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <p className="text-xs text-slate-500 font-medium">発音ドリル — 個別に練習・検証:</p>
              {drills.map((drill, i) => (
                <DrillCard key={i} drill={drill} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
