'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface TTSPlayerProps {
  text: string;
  onPlayStart?: () => void;
  onPlayEnd?: () => void;
}

const SPEEDS = [0.75, 1.0, 1.25] as const;

// Rank voices by naturalness. Higher score = more natural.
function voiceScore(v: SpeechSynthesisVoice): number {
  let score = 0;
  const name = v.name.toLowerCase();
  if (name.includes('premium')) score += 50;
  if (name.includes('natural')) score += 40;
  if (name.includes('enhanced')) score += 30;
  if (name.includes('zoe')) score += 25;
  if (name.includes('evan')) score += 24;
  if (name.includes('ava')) score += 23;
  if (name.includes('samantha')) score += 20;
  if (name.includes('karen')) score += 18;
  if (name.includes('daniel')) score += 18;
  if (v.lang === 'en-US') score += 10;
  else if (v.lang === 'en-GB') score += 8;
  else if (v.lang.startsWith('en')) score += 5;
  if (!name.includes('compact')) score += 3;
  return score;
}

function pickBestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined;
  return [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

// Build a map of word-boundary character offsets for seeking.
function buildWordBoundaries(text: string): number[] {
  const boundaries: number[] = [0];
  const re = /\s+/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    const nextWordStart = match.index + match[0].length;
    if (nextWordStart < text.length) boundaries.push(nextWordStart);
  }
  return boundaries;
}

// Find the nearest word boundary at or before the given character index.
function snapToWordBoundary(boundaries: number[], charIndex: number): number {
  let lo = 0, hi = boundaries.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (boundaries[mid] <= charIndex) lo = mid;
    else hi = mid - 1;
  }
  return boundaries[lo];
}

export default function TTSPlayer({ text, onPlayStart, onPlayEnd }: TTSPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const [progress, setProgress] = useState(0); // 0–1
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const baseOffsetRef = useRef(0); // char offset when playing a substring
  const wordBoundariesRef = useRef<number[]>(buildWordBoundaries(text));
  const hasStartedRef = useRef(false);
  const isSeeking = useRef(false);

  useEffect(() => {
    wordBoundariesRef.current = buildWordBoundaries(text);
  }, [text]);

  useEffect(() => {
    function loadVoices() {
      const allVoices = speechSynthesis.getVoices();
      setVoices(allVoices.filter((v) => v.lang.startsWith('en')));
    }
    loadVoices();
    speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => speechSynthesis.removeEventListener('voiceschanged', loadVoices);
  }, []);

  const playFrom = useCallback((fromCharIndex: number) => {
    speechSynthesis.cancel();

    const subText = text.substring(fromCharIndex);
    if (!subText.trim()) {
      setPlaying(false);
      setProgress(1);
      return;
    }

    baseOffsetRef.current = fromCharIndex;
    const utterance = new SpeechSynthesisUtterance(subText);
    utterance.rate = speed;

    const preferred = pickBestVoice(voices);
    if (preferred) utterance.voice = preferred;

    utterance.onboundary = (e) => {
      if (e.name === 'word') {
        const globalCharIndex = baseOffsetRef.current + e.charIndex;
        setProgress(globalCharIndex / text.length);
      }
    };

    utterance.onstart = () => {
      setPlaying(true);
      if (!hasStartedRef.current) {
        hasStartedRef.current = true;
        onPlayStart?.();
      }
    };

    utterance.onend = () => {
      setPlaying(false);
      if (!isSeeking.current) {
        setProgress(1);
        onPlayEnd?.();
      }
    };

    utterance.onerror = (e) => {
      // 'interrupted' fires on cancel during seek — not a real error
      if (e.error !== 'interrupted') {
        setPlaying(false);
      }
    };

    speechSynthesis.speak(utterance);
  }, [text, speed, voices, onPlayStart, onPlayEnd]);

  const play = useCallback(() => {
    hasStartedRef.current = false;
    setProgress(0);
    playFrom(0);
  }, [playFrom]);

  const stop = useCallback(() => {
    speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const fraction = parseFloat(e.target.value);
    const charIndex = Math.floor(fraction * text.length);
    const snapped = snapToWordBoundary(wordBoundariesRef.current, charIndex);
    setProgress(fraction);

    if (playing) {
      isSeeking.current = true;
      speechSynthesis.cancel();
      // Small delay to let cancel settle before re-speaking
      setTimeout(() => {
        isSeeking.current = false;
        playFrom(snapped);
      }, 50);
    } else {
      baseOffsetRef.current = snapped;
    }
  }

  function handleSeekPlay() {
    // Resume from current seek position
    const charIndex = Math.floor(progress * text.length);
    const snapped = snapToWordBoundary(wordBoundariesRef.current, charIndex);
    hasStartedRef.current = false;
    playFrom(snapped);
  }

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed as typeof SPEEDS[number]);
    setSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
  };

  return (
    <div className="space-y-2">
      {/* Seek bar */}
      <div className="flex items-center gap-2">
        <input
          type="range"
          min="0"
          max="1"
          step="0.005"
          value={progress}
          onChange={handleSeek}
          className="flex-1 h-1.5 accent-blue-500 cursor-pointer"
        />
        <span className="text-[10px] text-slate-400 font-mono w-8 text-right">
          {Math.round(progress * 100)}%
        </span>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        {!playing ? (
          <Button type="button" variant="outline" size="sm" onClick={progress > 0 && progress < 1 ? handleSeekPlay : play}>
            {progress > 0 && progress < 1 ? '途中から再生' : '再生'}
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
        <Button type="button" variant="outline" size="sm" onClick={play}>
          最初から
        </Button>
        <button
          type="button"
          onClick={cycleSpeed}
          className="text-xs px-2 py-1 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors font-mono"
        >
          {speed}x
        </button>
      </div>
    </div>
  );
}
