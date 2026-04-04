'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import TextInput from '@/components/TextInput';
import type { FileEntry, SourceType } from '@/components/TextInput';
import type { ExtractionResult } from '@/types';

interface FileProgress {
  status: 'pending' | 'loading' | 'done' | 'error';
  progress: number;
  detail: string;
  phraseCount: number;
}

interface BatchState {
  total: number;
  completed: number;
  totalPhrases: number;
  files: { name: string; progress: FileProgress }[];
}

async function extractOneStreaming(
  text: string,
  title: string,
  sourceType: SourceType,
  onProgress: (current: number, total: number, phase: string) => void,
): Promise<{ results: ExtractionResult[]; sessionId?: number }> {
  const res = await fetch('/api/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, title, sourceType }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? res.statusText);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Stream not available');

  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: { results: ExtractionResult[]; sessionId?: number } | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.trim()) continue;
      const parsed = JSON.parse(line);
      if (parsed.type === 'progress') {
        onProgress(parsed.current, parsed.total, parsed.phase);
      } else if (parsed.type === 'result') {
        finalResult = { results: parsed.results ?? [], sessionId: parsed.sessionId };
      } else if (parsed.type === 'error') {
        throw new Error(parsed.error);
      }
    }
  }

  if (!finalResult) throw new Error('No result received');
  return finalResult;
}

export default function ImportPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [batch, setBatch] = useState<BatchState | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const allResultsRef = useRef<ExtractionResult[]>([]);

  function updateFileProgress(index: number, update: Partial<FileProgress>) {
    setBatch((prev) => {
      if (!prev) return prev;
      const files = [...prev.files];
      files[index] = { ...files[index], progress: { ...files[index].progress, ...update } };
      return { ...prev, files };
    });
  }

  async function processFiles(files: FileEntry[]) {
    setIsLoading(true);
    allResultsRef.current = [];
    const initial: BatchState = {
      total: files.length,
      completed: 0,
      totalPhrases: 0,
      files: files.map((f) => ({
        name: f.name,
        progress: { status: 'pending' as const, progress: 0, detail: '待機中', phraseCount: 0 },
      })),
    };
    setBatch(initial);

    const errors: string[] = [];
    let completed = 0;
    let totalPhrases = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      updateFileProgress(i, { status: 'loading', progress: 0, detail: '抽出を開始しています...' });
      try {
        const { results } = await extractOneStreaming(
          file.text,
          file.name,
          file.sourceType ?? 'meeting',
          (current, total, phase) => {
            const pct = current / total;
            const detail = phase === 'waiting'
              ? `レート制限の待機中... (${current}/${total})`
              : `チャンク ${current}/${total} を抽出中...`;
            updateFileProgress(i, { progress: pct, detail });
          },
        );
        const count = results.length;
        totalPhrases += count;
        updateFileProgress(i, { status: 'done', progress: 1, detail: `${count} 件抽出`, phraseCount: count });
        completed++;
        allResultsRef.current.push(...results);
      } catch (e) {
        updateFileProgress(i, { status: 'error', detail: '失敗' });
        completed++;
        errors.push(`${file.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
      setBatch((prev) => prev && ({ ...prev, completed, totalPhrases }));
    }

    if (allResultsRef.current.length > 0) {
      sessionStorage.setItem('extractionResults', JSON.stringify(allResultsRef.current));
      sessionStorage.removeItem('sessionId');
      if (errors.length > 0) {
        setImportError(`一部ファイルでエラーが発生しました:\n${errors.join('\n')}`);
      }
      router.push('/review');
    } else {
      setImportError(`すべてのファイルで抽出に失敗しました:\n${errors.join('\n')}`);
    }

    setIsLoading(false);
  }

  function handleSubmit(text: string, sourceType: SourceType = 'meeting') {
    processFiles([{ name: 'テキスト入力', text, sourceType }]);
  }

  function handleSubmitBatch(files: FileEntry[]) {
    processFiles(files);
  }

  const overallPercent = batch
    ? Math.round((batch.files.reduce((sum, f) => sum + f.progress.progress, 0) / batch.total) * 100)
    : 0;

  return (
    <div className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">テキストをインポート</h1>
        <p className="text-slate-500 mt-1 text-sm">
          テキストやPDFを取り込んで、英語フレーズを自動抽出します。日本語のPDFは自動で英訳されます
        </p>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <p className="font-medium">処理速度について</p>
        <p className="mt-1 text-amber-700">
          ファイルは<strong>1件ずつ順番に</strong>処理されます。
          何件でもまとめてアップロードできますが、件数に応じて処理時間が長くなります。
          アップロード後はページを閉じずにお待ちください。
        </p>
      </div>

      {importError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm flex justify-between items-start">
          <pre className="whitespace-pre-wrap">{importError}</pre>
          <button type="button" onClick={() => setImportError(null)} className="text-red-400 hover:text-red-600 ml-2 shrink-0">✕</button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <TextInput onSubmit={handleSubmit} onSubmitBatch={handleSubmitBatch} isLoading={isLoading} />

        {batch && isLoading && (
          <div className="mt-5 space-y-4">
            {/* Overall summary */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">
                全体: {batch.completed} / {batch.total} 件完了
              </span>
              <div className="flex items-center gap-3">
                {batch.totalPhrases > 0 && (
                  <span className="text-sm font-medium text-green-600">
                    累計 {batch.totalPhrases} フレーズ
                  </span>
                )}
                <span className="text-sm text-slate-500">{overallPercent}%</span>
              </div>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2">
              <div
                className="bg-slate-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${overallPercent}%` }}
              />
            </div>

            {/* Per-file progress — scrollable for many files */}
            <div className="max-h-80 overflow-y-auto space-y-3 pr-1">
              {batch.files.map((file, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-center shrink-0">
                      {file.progress.status === 'done' && <span className="text-green-500">✓</span>}
                      {file.progress.status === 'error' && <span className="text-red-500">✕</span>}
                      {file.progress.status === 'loading' && <span className="text-blue-500 animate-spin inline-block">⟳</span>}
                      {file.progress.status === 'pending' && <span className="text-slate-300">○</span>}
                    </span>
                    <span className={`truncate font-medium ${
                      file.progress.status === 'loading' ? 'text-slate-800' :
                      file.progress.status === 'done' ? 'text-slate-400' :
                      file.progress.status === 'error' ? 'text-red-500' :
                      'text-slate-400'
                    }`}>
                      {file.name}
                    </span>
                    <span className={`ml-auto shrink-0 text-xs ${
                      file.progress.status === 'loading' ? 'text-blue-500' :
                      file.progress.status === 'done' ? 'text-green-500' :
                      file.progress.status === 'error' ? 'text-red-400' :
                      'text-slate-400'
                    }`}>
                      {file.progress.detail}
                    </span>
                  </div>
                  {file.progress.status !== 'pending' && (
                    <div className="ml-7 w-[calc(100%-1.75rem)]">
                      <div className="w-full bg-slate-100 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all duration-500 ${
                            file.progress.status === 'done' ? 'bg-green-400' :
                            file.progress.status === 'error' ? 'bg-red-400' :
                            'bg-blue-400'
                          }`}
                          style={{ width: `${Math.round(file.progress.progress * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
