"use client";

import { useRef, useState, useCallback } from "react";
import { compressImage } from "@/lib/utils";
import Button from "@/components/ui/Button";

interface FileUploadProps {
  maxFiles?: number;
  onImagesReady: (images: string[]) => void;
}

export default function FileUpload({
  maxFiles = 3,
  onImagesReady,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [bases, setBases] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);

  const handleFiles = useCallback(
    async (files: FileList) => {
      setProcessing(true);
      const newPreviews: string[] = [...previews];
      const newBases: string[] = [...bases];

      for (let i = 0; i < files.length && newBases.length < maxFiles; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;

        const base64 = await compressImage(file, 1200, 0.85);
        newBases.push(base64);
        newPreviews.push(`data:image/jpeg;base64,${base64}`);
      }

      setPreviews(newPreviews);
      setBases(newBases);
      setProcessing(false);
    },
    [previews, bases, maxFiles]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles]
  );

  const removeImage = (index: number) => {
    setPreviews((p) => p.filter((_, i) => i !== index));
    setBases((b) => b.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className="border-2 border-dashed border-border rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 transition-colors"
      >
        <svg
          className="w-10 h-10 text-muted mb-3"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <p className="text-sm text-muted">
          이미지를 드래그하거나 탭하여 업로드
        </p>
        <p className="text-xs text-muted mt-1">최대 {maxFiles}장</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {/* Previews */}
      {previews.length > 0 && (
        <div className="flex gap-3 flex-wrap">
          {previews.map((src, i) => (
            <div key={i} className="relative">
              <img
                src={src}
                alt={`업로드 ${i + 1}`}
                className="w-24 h-24 object-cover rounded-xl border border-border"
              />
              <button
                onClick={() => removeImage(i)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Submit */}
      {bases.length > 0 && (
        <Button
          onClick={() => onImagesReady(bases)}
          loading={processing}
          size="lg"
          className="w-full"
        >
          {bases.length}장 분석하기
        </Button>
      )}
    </div>
  );
}
