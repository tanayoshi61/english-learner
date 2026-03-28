'use client';

import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Drill } from '@/types';

interface DrillCardProps {
  drill: Drill;
}

export default function DrillCard({ drill }: DrillCardProps) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState<'good' | 'retry' | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const start = useCallback(async () => {
    setTranscript('');
    setResult(null);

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
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        await transcribeAndCheck(audioBlob);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
    } catch {
      // microphone access denied
    }
  }, []);

  const stop = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }, []);

  async function transcribeAndCheck(audioBlob: Blob) {
    setTranscribing(true);
    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');

      const res = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        setTranscribing(false);
        return;
      }

      const data = await res.json();
      const spoken = (data.transcript ?? '').trim();
      setTranscript(spoken);

      const spokenLower = spoken.toLowerCase().replace(/[^a-z\s]/g, '');
      const targetLower = drill.word.toLowerCase().replace(/[^a-z\s]/g, '');
      if (spokenLower.includes(targetLower)) {
        setResult('good');
      } else {
        setResult('retry');
      }
    } catch {
      setResult('retry');
    } finally {
      setTranscribing(false);
    }
  }

  return (
    <div className="bg-slate-50 rounded-lg p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-slate-900">{drill.word}</span>
            <span className="text-sm font-mono text-blue-600">{drill.ipa}</span>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">{drill.issue}</p>
          <p className="text-xs text-slate-500 mt-0.5">{drill.tip}</p>
        </div>
      </div>

      {/* Practice phrase */}
      <div className="bg-white rounded-md px-3 py-2 border border-slate-200">
        <p className="text-xs text-slate-400 mb-0.5">練習フレーズ:</p>
        <p className="text-sm font-medium text-slate-800">{drill.practice_phrase}</p>
      </div>

      {/* Record & verify */}
      <div className="flex items-center gap-2">
        {!recording ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={start}
            disabled={transcribing}
            className="text-xs h-7"
          >
            {transcribing ? '認識中...' : '発音する'}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            className="bg-red-500 hover:bg-red-600 text-white text-xs h-7"
            onClick={stop}
          >
            <span className="inline-block w-1.5 h-1.5 bg-white rounded-full animate-pulse mr-1" />
            停止
          </Button>
        )}

        {result === 'good' && (
          <span className="text-xs text-green-600 font-medium">認識OK — よく発音できています</span>
        )}
        {result === 'retry' && (
          <span className="text-xs text-amber-600 font-medium">もう一度トライしてみましょう</span>
        )}
      </div>

      {/* Transcript */}
      {transcript && !transcribing && (
        <p className="text-xs text-slate-600">
          認識結果: {transcript}
        </p>
      )}
    </div>
  );
}
