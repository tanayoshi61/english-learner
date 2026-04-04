'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface TTSPlayerProps {
  text: string;
  onPlayStart?: () => void;
  onPlayEnd?: () => void;
}

const SPEEDS = [0.75, 1.0, 1.25] as const;

// LRU cache: text → blob URL (max 10 entries to prevent memory leak)
const MAX_CACHE_SIZE = 10;
const audioCache = new Map<string, string>();

function evictOldestCacheEntry() {
  if (audioCache.size >= MAX_CACHE_SIZE) {
    const oldest = audioCache.keys().next().value;
    if (oldest !== undefined) {
      const url = audioCache.get(oldest);
      if (url) URL.revokeObjectURL(url);
      audioCache.delete(oldest);
    }
  }
}

async function fetchTtsAudio(text: string): Promise<string> {
  const cached = audioCache.get(text);
  if (cached) return cached;

  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) throw new Error('TTS request failed');

  const blob = await res.blob();
  evictOldestCacheEntry();
  const url = URL.createObjectURL(blob);
  audioCache.set(text, url);
  return url;
}

export default function TTSPlayer({ text, onPlayStart, onPlayEnd }: TTSPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [prefetched, setPrefetched] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Prefetch audio on mount so it's ready when user hits play
  useEffect(() => {
    let cancelled = false;
    fetchTtsAudio(text)
      .then(() => { if (!cancelled) setPrefetched(true); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [text]);

  const play = useCallback(async () => {
    try {
      setLoading(true);

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      const url = await fetchTtsAudio(text);
      const audio = new Audio(url);
      audio.playbackRate = speed;
      audioRef.current = audio;

      audio.ontimeupdate = () => {
        if (audio.duration > 0) {
          setProgress(audio.currentTime / audio.duration);
        }
      };

      audio.onplay = () => {
        setPlaying(true);
        setLoading(false);
        onPlayStart?.();
      };

      audio.onended = () => {
        setPlaying(false);
        setProgress(1);
        onPlayEnd?.();
      };

      audio.onerror = () => {
        setPlaying(false);
        setLoading(false);
      };

      setProgress(0);
      await audio.play();
    } catch (error) {
      console.error('TTS playback error:', error);
      setLoading(false);
      setPlaying(false);
    }
  }, [text, speed, onPlayStart, onPlayEnd]);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlaying(false);
    setProgress(0);
  }, []);

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const fraction = parseFloat(e.target.value);
    setProgress(fraction);
    if (audioRef.current && audioRef.current.duration > 0) {
      audioRef.current.currentTime = fraction * audioRef.current.duration;
    }
  }

  const cycleSpeed = useCallback(() => {
    const idx = SPEEDS.indexOf(speed as typeof SPEEDS[number]);
    const newSpeed = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(newSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = newSpeed;
    }
  }, [speed]);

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
          aria-label="再生位置"
          aria-valuetext={`${Math.round(progress * 100)}%`}
          className="flex-1 h-1.5 accent-blue-500 cursor-pointer"
        />
        <span className="text-[10px] text-slate-400 font-mono w-8 text-right">
          {Math.round(progress * 100)}%
        </span>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        {!playing ? (
          <Button type="button" variant="outline" size="sm" onClick={play} disabled={loading}>
            {loading ? '読込中...' : prefetched ? '再生' : '準備中...'}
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
