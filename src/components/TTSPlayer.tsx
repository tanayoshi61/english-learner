'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface TTSPlayerProps {
  text: string;
  onPlayStart?: () => void;
  onPlayEnd?: () => void;
}

const SPEEDS = [0.75, 1.0, 1.25] as const;

export default function TTSPlayer({ text, onPlayStart, onPlayEnd }: TTSPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    function loadVoices() {
      const allVoices = speechSynthesis.getVoices();
      const enVoices = allVoices.filter((v) => v.lang.startsWith('en'));
      setVoices(enVoices);
    }
    loadVoices();
    speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => speechSynthesis.removeEventListener('voiceschanged', loadVoices);
  }, []);

  const stop = useCallback(() => {
    speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    speechSynthesis.cancel(); // Chrome bug workaround

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = speed;

    // Prefer a natural-sounding en-US voice
    const preferred = voices.find((v) => v.lang === 'en-US' && v.name.includes('Samantha'))
      ?? voices.find((v) => v.lang === 'en-US')
      ?? voices[0];
    if (preferred) utterance.voice = preferred;

    utterance.onstart = () => {
      setPlaying(true);
      onPlayStart?.();
    };
    utterance.onend = () => {
      setPlaying(false);
      onPlayEnd?.();
    };
    utterance.onerror = () => {
      setPlaying(false);
    };

    utteranceRef.current = utterance;
    speechSynthesis.speak(utterance);
  }, [text, speed, voices, onPlayStart, onPlayEnd]);

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed as typeof SPEEDS[number]);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(next);
  };

  return (
    <div className="flex items-center gap-2">
      {!playing ? (
        <Button type="button" variant="outline" size="sm" onClick={play}>
          再生
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          className="bg-red-500 hover:bg-red-600 text-white"
          onClick={stop}
        >
          停止
        </Button>
      )}
      <Button type="button" variant="outline" size="sm" onClick={play} disabled={playing}>
        リプレイ
      </Button>
      <button
        type="button"
        onClick={cycleSpeed}
        className="text-xs px-2 py-1 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors font-mono"
      >
        {speed}x
      </button>
    </div>
  );
}
