'use client';

import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export interface FileEntry {
  name: string;
  text: string;
}

interface TextInputProps {
  onSubmit: (text: string, title: string) => void;
  onSubmitBatch: (files: FileEntry[]) => void;
  isLoading: boolean;
}

function isAcceptedFile(file: File): boolean {
  return file.name.endsWith('.txt') || file.name.endsWith('.md');
}

export default function TextInput({ onSubmit, onSubmitBatch, isLoading }: TextInputProps) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const readFiles = useCallback((fileList: File[]) => {
    const accepted = fileList.filter(isAcceptedFile);
    if (accepted.length === 0) return;

    if (accepted.length === 1 && files.length === 0) {
      const file = accepted[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        setText(ev.target?.result as string ?? '');
      };
      reader.readAsText(file);
      setFiles([]);
    } else {
      const entries: FileEntry[] = [...files];
      let loaded = 0;
      accepted.forEach((file) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          entries.push({ name: file.name, text: ev.target?.result as string ?? '' });
          loaded++;
          if (loaded === accepted.length) {
            setFiles([...entries]);
            setText('');
          }
        };
        reader.readAsText(file);
      });
    }
  }, [files]);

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
      onSubmit(text, title);
    }
  }

  const hasContent = files.length > 0 || text.trim().length > 0;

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
          <p className="mt-1 text-xs">またはクリックして選択（.txt, .md・複数可）</p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md"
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

      {files.length === 0 && (
        <>
          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-slate-200" />
            <span className="px-3 text-xs text-slate-400">または直接入力</span>
            <div className="flex-1 border-t border-slate-200" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              タイトル（任意）
            </label>
            <Input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例: 週次定例 2026-03-19"
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              会議テキスト
            </label>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="会議の文字起こしや議事録をここに貼り付けてください..."
              className="min-h-[240px] resize-y font-mono text-sm"
              disabled={isLoading}
            />
          </div>
        </>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={isLoading || !hasContent}>
          {isLoading ? '抽出中...' : files.length > 1 ? `${files.length} 件を一括抽出` : 'フレーズを抽出'}
        </Button>
      </div>
    </form>
  );
}
