'use client';

import type { DiffWord } from '@/types';

interface TextDiffProps {
  diffWords: DiffWord[];
}

export function computeDiff(original: string, userText: string): DiffWord[] {
  const origTokens = original.split(/\s+/).filter(Boolean);
  const userTokens = userText.split(/\s+/).filter(Boolean);

  const normalize = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

  const n = origTokens.length;
  const m = userTokens.length;

  // LCS table
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (normalize(origTokens[i - 1]) === normalize(userTokens[j - 1])) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to build alignment
  const result: DiffWord[] = [];
  let i = n, j = m;

  // Collect in reverse, then reverse
  const reversed: DiffWord[] = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && normalize(origTokens[i - 1]) === normalize(userTokens[j - 1])) {
      reversed.push({ type: 'correct', word: userTokens[j - 1] });
      i--; j--;
    } else if (i > 0 && j > 0 && dp[i - 1][j] <= dp[i][j - 1] && dp[i - 1][j - 1] < dp[i][j]) {
      // Neither skipping orig nor user improves LCS — these are a substitution pair
      reversed.push({ type: 'wrong', word: userTokens[j - 1], expected: origTokens[i - 1] });
      i--; j--;
    } else if (i > 0 && (j === 0 || dp[i - 1][j] >= dp[i][j - 1])) {
      reversed.push({ type: 'missing', word: origTokens[i - 1] });
      i--;
    } else {
      reversed.push({ type: 'extra', word: userTokens[j - 1] });
      j--;
    }
  }

  for (let k = reversed.length - 1; k >= 0; k--) {
    result.push(reversed[k]);
  }

  return result;
}

export default function TextDiff({ diffWords }: TextDiffProps) {
  return (
    <div className="flex flex-wrap gap-1 leading-relaxed">
      {diffWords.map((dw, i) => {
        switch (dw.type) {
          case 'correct':
            return (
              <span key={i} className="px-1 py-0.5 rounded bg-green-100 text-green-800 text-sm">
                {dw.word}
              </span>
            );
          case 'missing':
            return (
              <span key={i} className="px-1 py-0.5 rounded bg-red-100 text-red-600 text-sm line-through">
                {dw.word}
              </span>
            );
          case 'wrong':
            return (
              <span
                key={i}
                className="px-1 py-0.5 rounded bg-yellow-100 text-yellow-800 text-sm cursor-help"
                title={`correct: ${dw.expected}`}
              >
                {dw.word}
              </span>
            );
          case 'extra':
            return (
              <span key={i} className="px-1 py-0.5 rounded bg-slate-100 text-slate-400 text-sm italic">
                {dw.word}
              </span>
            );
        }
      })}
    </div>
  );
}
