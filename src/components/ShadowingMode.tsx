'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import TTSPlayer from '@/components/TTSPlayer';
import TextDiff, { computeDiff } from '@/components/TextDiff';
import RadarChart from '@/components/RadarChart';
import DrillCard from '@/components/DrillCard';
import type { ShadowingEvaluation, DiffWord, Drill } from '@/types';

interface ShadowingModeProps {
  sentence: string;
  onNext?: () => void;
}

type Phase = 'ready' | 'shadowing' | 'processing' | 'result';

export default function ShadowingMode({ sentence, onNext }: ShadowingModeProps) {
  const [phase, setPhase] = useState<Phase>('ready');
  const [transcript, setTranscript] = useState('');
  const [diff, setDiff] = useState<DiffWord[]>([]);
  const [evaluation, setEvaluation] = useState<ShadowingEvaluation | null>(null);
  const [drills, setDrills] = useState<Drill[]>([]);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        await processRecording(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setPhase('shadowing');
    } catch {
      setError('マイクへのアクセスが拒否されました');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (stopTimerRef.current) {
      clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  function handlePlayStart() {
    startRecording();
  }

  function handlePlayEnd() {
    // +2 second buffer after TTS ends
    stopTimerRef.current = setTimeout(() => {
      stopRecording();
    }, 2000);
  }

  async function processRecording(audioBlob: Blob) {
    setPhase('processing');
    setError('');

    try {
      // Transcribe
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');
      const transcribeRes = await fetch('/api/transcribe', { method: 'POST', body: formData });
      if (!transcribeRes.ok) {
        const err = await transcribeRes.json().catch(() => ({}));
        throw new Error(err.error ?? transcribeRes.statusText);
      }
      const { transcript: userTranscript } = await transcribeRes.json();
      setTranscript(userTranscript);

      // Diff
      const diffResult = computeDiff(sentence, userTranscript);
      setDiff(diffResult);

      // Evaluate
      setEvaluating(true);
      const evalRes = await fetch('/api/evaluate-shadowing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSentence: sentence, userTranscript }),
      });
      if (!evalRes.ok) {
        const err = await evalRes.json().catch(() => ({}));
        throw new Error(err.error ?? evalRes.statusText);
      }
      const evalData = await evalRes.json();
      setEvaluation(evalData);
      setDrills(evalData.drills ?? []);
      setPhase('result');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase('result');
    } finally {
      setEvaluating(false);
    }
  }

  function handleRetry() {
    setPhase('ready');
    setTranscript('');
    setDiff([]);
    setEvaluation(null);
    setDrills([]);
    setError('');
  }

  return (
    <div className="space-y-4">
      {/* Text display — shadowing shows text */}
      <div className="bg-slate-50 rounded-lg p-4 space-y-2">
        <p className="text-xs text-slate-500">テキストを見ながら、音声に合わせて発話してください</p>
        <p className="text-sm text-slate-900 leading-relaxed">{sentence}</p>
        <TTSPlayer
          text={sentence}
          onPlayStart={handlePlayStart}
          onPlayEnd={handlePlayEnd}
        />
      </div>

      {/* Shadowing in progress */}
      {phase === 'shadowing' && (
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          <span className="text-sm text-slate-600">シャドーイング中...</span>
          <Button
            type="button"
            size="sm"
            className="bg-red-500 hover:bg-red-600 text-white ml-2"
            onClick={stopRecording}
          >
            手動停止
          </Button>
        </div>
      )}

      {/* Processing */}
      {phase === 'processing' && (
        <p className="text-sm text-slate-500 animate-pulse">文字起こし・評価中...</p>
      )}

      {/* Results */}
      {phase === 'result' && (
        <div className="space-y-4">
          {/* User transcript */}
          {transcript && (
            <div className="bg-slate-50 rounded-md p-3">
              <p className="text-xs text-slate-500 mb-1">あなたの発話:</p>
              <p className="text-sm text-slate-800">{transcript}</p>
            </div>
          )}

          {/* Diff */}
          {diff.length > 0 && (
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
          )}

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
              </div>

              <RadarChart
                labels={['RA', 'FL', 'PR', 'RT']}
                values={[
                  evaluation.reproduction_accuracy,
                  evaluation.fluency,
                  evaluation.pronunciation,
                  evaluation.rhythm_timing,
                ]}
                maxValue={9}
                size={200}
              />

              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div>
                  <p className="font-medium text-slate-700">{evaluation.reproduction_accuracy.toFixed(1)}</p>
                  <p className="text-slate-400">再現度</p>
                </div>
                <div>
                  <p className="font-medium text-slate-700">{evaluation.fluency.toFixed(1)}</p>
                  <p className="text-slate-400">流暢さ</p>
                </div>
                <div>
                  <p className="font-medium text-slate-700">{evaluation.pronunciation.toFixed(1)}</p>
                  <p className="text-slate-400">発音</p>
                </div>
                <div>
                  <p className="font-medium text-slate-700">{evaluation.rhythm_timing.toFixed(1)}</p>
                  <p className="text-slate-400">リズム</p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-2">
                <p className="text-sm text-slate-700">{evaluation.feedback}</p>
              </div>
              <div className="border-t border-slate-100 pt-2">
                <p className="text-xs text-slate-500 mb-1 font-medium">改善ポイント:</p>
                <p className="text-sm text-slate-700">{evaluation.improvements}</p>
              </div>

              {drills.length > 0 && (
                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <p className="text-xs text-slate-500 font-medium">発音ドリル:</p>
                  {drills.map((drill, i) => (
                    <DrillCard key={i} drill={drill} />
                  ))}
                </div>
              )}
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
