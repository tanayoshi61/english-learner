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
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [drills, setDrills] = useState<Drill[]>([]);
  const [error, setError] = useState('');
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = useCallback(async () => {
    setTranscript('');
    setEvaluation(null);
    setDrills([]);
    setError('');
    setRecordingTime(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        await transcribeAudio(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch {
      setError('マイクへのアクセスが拒否されました');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }, []);

  async function transcribeAudio(audioBlob: Blob) {
    setTranscribing(true);
    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');

      const res = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? res.statusText);
      }

      const data = await res.json();
      setTranscript(data.transcript);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setTranscribing(false);
    }
  }

  async function evaluate() {
    if (!transcript) return;
    setEvaluating(true);
    setError('');
    try {
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSentence, userTranscript: transcript }),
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

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex items-center gap-2">
        {!recording ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startRecording}
            disabled={evaluating || transcribing}
          >
            録音開始
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            className="bg-red-500 hover:bg-red-600 text-white"
            onClick={stopRecording}
          >
            <span className="inline-block w-2 h-2 bg-white rounded-full animate-pulse mr-1.5" />
            録音停止
          </Button>
        )}
        {transcript && !recording && !transcribing && (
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

      {/* Recording indicator */}
      {recording && (
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          <span className="text-sm text-slate-600">録音中... {formatTime(recordingTime)}</span>
        </div>
      )}

      {/* Transcribing indicator */}
      {transcribing && (
        <p className="text-sm text-slate-500 animate-pulse">文字起こし中...</p>
      )}

      {/* Transcript */}
      {transcript && !transcribing && (
        <div className="bg-slate-50 rounded-md p-3">
          <p className="text-xs text-slate-500 mb-1">あなたの発話:</p>
          <p className="text-sm text-slate-800">{transcript}</p>
        </div>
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
