'use client';

import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

export type SourceType = 'meeting' | 'reading';

export interface FileEntry {
  name: string;
  text: string;
  sourceType: SourceType;
}

interface TextInputProps {
  onSubmit: (text: string, sourceType: SourceType) => void;
  onSubmitBatch: (files: FileEntry[]) => void;
  isLoading: boolean;
}

function isAcceptedFile(file: File): boolean {
  return file.name.endsWith('.txt') || file.name.endsWith('.md') || file.name.endsWith('.pdf');
}

export default function TextInput({ onSubmit, onSubmitBatch, isLoading }: TextInputProps) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [parsingPdfs, setParsingPdfs] = useState<Set<string>>(new Set());
  const [sourceType, setSourceType] = useState<SourceType>('meeting');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const parsePdf = useCallback(async (file: File): Promise<FileEntry> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/parse-pdf', { method: 'POST', body: formData });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error ?? 'PDF解析に失敗しました');
    }
    const data = await res.json();
    const suffix = data.wasTranslated ? ' (翻訳済)' : '';
    return { name: file.name + suffix, text: data.text, sourceType: 'reading' as SourceType };
  }, []);

  const readFiles = useCallback(async (fileList: File[]) => {
    const accepted = fileList.filter(isAcceptedFile);
    if (accepted.length === 0) return;

    const pdfFiles = accepted.filter((f) => f.name.endsWith('.pdf'));
    const textFiles = accepted.filter((f) => !f.name.endsWith('.pdf'));

    // Track parsing PDFs
    if (pdfFiles.length > 0) {
      setParsingPdfs((prev) => {
        const next = new Set(prev);
        pdfFiles.forEach((f) => next.add(f.name));
        return next;
      });
    }

    // Read text files client-side
    const textEntries: FileEntry[] = await Promise.all(
      textFiles.map(
        (file) =>
          new Promise<FileEntry>((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => {
              resolve({ name: file.name, text: (ev.target?.result as string) ?? '', sourceType: 'meeting' });
            };
            reader.readAsText(file);
          })
      )
    );

    // Parse PDFs server-side
    const pdfEntries: FileEntry[] = [];
    for (const file of pdfFiles) {
      try {
        const entry = await parsePdf(file);
        pdfEntries.push(entry);
      } catch (e) {
        alert(`${file.name}: ${e instanceof Error ? e.message : 'PDF解析に失敗しました'}`);
      } finally {
        setParsingPdfs((prev) => {
          const next = new Set(prev);
          next.delete(file.name);
          return next;
        });
      }
    }

    const allEntries = [...textEntries, ...pdfEntries];
    if (allEntries.length === 0) return;

    if (allEntries.length === 1 && files.length === 0) {
      setText(allEntries[0].text);
      setFiles([]);
    } else {
      setFiles((prev) => [...prev, ...allEntries]);
      setText('');
    }
  }, [files, parsePdf]);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files;
    if (!selected || selected.length === 0) return;
    readFiles(Array.from(selected));
    e.target.value = '';
  }

  function handleDragEnter(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setDragging(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragging(false);
    }
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setDragging(false);
    if (isLoading) return;
    const droppedFiles = Array.from(e.dataTransfer.files);
    if (droppedFiles.length > 0) {
      readFiles(droppedFiles);
    }
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length > 0) {
      onSubmitBatch(files);
    } else if (text.trim()) {
      onSubmit(text, sourceType);
    }
  }

  const hasContent = files.length > 0 || text.trim().length > 0;
  const isParsing = parsingPdfs.size > 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Drop zone */}
      <div
        className={`relative rounded-lg border-2 border-dashed transition-colors p-6 text-center cursor-pointer ${
          dragging
            ? 'border-slate-500 bg-slate-100'
            : 'border-slate-200 hover:border-slate-300'
        }`}
        onClick={() => fileInputRef.current?.click()}
      >
        <div className="text-slate-400 text-sm">
          <p className="font-medium text-slate-600">
            ファイルをドラッグ&ドロップ
          </p>
          <p className="mt-1 text-xs">またはクリックして選択（.txt, .md, .pdf・複数可）</p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.pdf"
          multiple
          className="hidden"
          onChange={handleFileUpload}
        />
        {dragging && (
          <div className="absolute inset-0 rounded-lg bg-slate-200/50 flex items-center justify-center">
            <p className="text-sm font-medium text-slate-600">ここにドロップ</p>
          </div>
        )}
      </div>

      {files.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-slate-700">
              選択されたファイル（{files.length} 件）
            </label>
            <button
              type="button"
              className="text-xs text-slate-500 hover:text-slate-700 underline"
              onClick={() => setFiles([])}
              disabled={isLoading}
            >
              すべてクリア
            </button>
          </div>
          <div className="space-y-1.5">
            {files.map((f, i) => (
              <div key={i} className="flex items-center gap-2 bg-slate-50 rounded-md px-3 py-2 text-sm">
                <span className="flex-1 text-slate-700 truncate">{f.name}</span>
                <span className="text-xs text-slate-400 shrink-0">
                  {Math.round(f.text.length / 1000)}k chars
                </span>
                <button
                  type="button"
                  className="text-slate-400 hover:text-red-500 text-xs shrink-0"
                  onClick={() => removeFile(i)}
                  disabled={isLoading}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {parsingPdfs.size > 0 && (
        <div className="space-y-1.5">
          {Array.from(parsingPdfs).map((name) => (
            <div key={name} className="flex items-center gap-2 bg-blue-50 rounded-md px-3 py-2 text-sm">
              <span className="text-blue-400 animate-spin inline-block">⟳</span>
              <span className="text-blue-700 truncate">{name}</span>
              <span className="text-xs text-blue-400 shrink-0">PDF解析・翻訳中...</span>
            </div>
          ))}
        </div>
      )}

      {files.length === 0 && (
        <>
          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-slate-200" />
            <span className="px-3 text-xs text-slate-400">または直接入力</span>
            <div className="flex-1 border-t border-slate-200" />
          </div>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <label className="block text-sm font-medium text-slate-700">テキスト</label>
              <div className="flex gap-1 bg-slate-100 rounded-md p-0.5">
                <button
                  type="button"
                  className={`px-2.5 py-1 text-xs rounded transition-colors ${
                    sourceType === 'meeting'
                      ? 'bg-white text-slate-700 shadow-sm font-medium'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                  onClick={() => setSourceType('meeting')}
                >
                  会議
                </button>
                <button
                  type="button"
                  className={`px-2.5 py-1 text-xs rounded transition-colors ${
                    sourceType === 'reading'
                      ? 'bg-white text-slate-700 shadow-sm font-medium'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                  onClick={() => setSourceType('reading')}
                >
                  読書・記事
                </button>
              </div>
            </div>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={sourceType === 'meeting'
                ? '会議の文字起こしや議事録をここに貼り付けてください...'
                : '小説・記事・論文などのテキストをここに貼り付けてください...'}
              className="min-h-[240px] resize-y font-mono text-sm"
              disabled={isLoading}
            />
          </div>
        </>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={isLoading || isParsing || !hasContent}>
          {isLoading ? '抽出中...' : files.length > 1 ? `${files.length} 件を一括抽出` : 'フレーズを抽出'}
        </Button>
      </div>
    </form>
  );
}
