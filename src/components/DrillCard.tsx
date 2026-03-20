'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Drill } from '@/types';

interface DrillCardProps {
  drill: Drill;
}

export default function DrillCard({ drill }: DrillCardProps) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [result, setResult] = useState<'good' | 'retry' | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const recognition = new SR();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) {
          finalText += r[0].transcript + ' ';
        } else {
          interimText += r[0].transcript;
        }
      }
      setTranscript(finalText.trim());
      setInterim(interimText);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognition.onerror = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
  }, []);

  const start = useCallback(() => {
    if (!recognitionRef.current) return;
    setTranscript('');
    setInterim('');
    setResult(null);
    try {
      recognitionRef.current.start();
      setListening(true);
    } catch {
      // already started
    }
  }, []);

  const stop = useCallback(() => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setListening(false);
  }, []);

  function checkResult() {
    const spoken = (transcript + ' ' + interim).trim().toLowerCase();
    const target = drill.word.toLowerCase();
    // Check if the target word appears in the spoken text
    if (spoken.includes(target) || spoken.replace(/[^a-z\s]/g, '').includes(target.replace(/[^a-z\s]/g, ''))) {
      setResult('good');
    } else {
      setResult('retry');
    }
  }

  // Auto-check when listening stops and we have text
  useEffect(() => {
    if (!listening && (transcript || interim) && result === null) {
      checkResult();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening]);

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
        {!listening ? (
          <Button type="button" variant="outline" size="sm" onClick={start} className="text-xs h-7">
            発音する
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
      {(transcript || interim) && (
        <p className="text-xs text-slate-600">
          認識結果: {transcript}
          {interim && <span className="text-slate-400">{transcript ? ' ' : ''}{interim}</span>}
        </p>
      )}
    </div>
  );
}
