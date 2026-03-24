"use client";

import { useRouter } from "next/navigation";
import { useState, useRef, useCallback } from "react";
import Header from "@/components/layout/Header";
import Button from "@/components/ui/Button";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { setActiveSessionData } from "@/lib/storage";
import { compressImage } from "@/lib/utils";

export default function CapturePage() {
  const router = useRouter();

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const [previews, setPreviews] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [pdfText, setPdfText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const maxImages = 3;

  const handleImageFiles = useCallback(
    async (files: FileList) => {
      setProcessing(true);
      const newPreviews = [...previews];
      const newImages = [...images];

      for (let i = 0; i < files.length && newImages.length < maxImages; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;
        const base64 = await compressImage(file, 1200, 0.85);
        newImages.push(base64);
        newPreviews.push(`data:image/jpeg;base64,${base64}`);
      }

      setPreviews(newPreviews);
      setImages(newImages);
      setProcessing(false);
    },
    [previews, images]
  );

  const handlePdfFile = useCallback(async (file: File) => {
    setProcessing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/extract-pdf", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "PDF 처리 실패");
      }

      const data = await res.json();
      setPdfText(data.text);
    } catch (err) {
      alert(err instanceof Error ? err.message : "PDF 처리에 실패했습니다");
    } finally {
      setProcessing(false);
    }
  }, []);

  const removeImage = (index: number) => {
    setPreviews((p) => p.filter((_, i) => i !== index));
    setImages((b) => b.filter((_, i) => i !== index));
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setError(null);

    try {
      let inputText = pdfText;
      let inputImages = images;

      const body = inputText
        ? { text: inputText }
        : { images: inputImages };

      const res = await fetch("/api/extract-and-summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error("분석에 실패했습니다");
      const data = await res.json();

      // keyPoints from API are KeyPoint[] objects — extract .point strings
      const keyPointStrings = data.keyPoints.map((kp: { point: string }) => kp.point);
      setActiveSessionData({
        text: data.text,
        keyPoints: keyPointStrings,
        summary: data.summary,
        language: data.language || "ko",
      });

      // Always route to /review (single flow)
      router.push("/review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다");
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (processing || isAnalyzing) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8">
        <LoadingSpinner size="lg" />
        <p className="text-muted text-center">
          {isAnalyzing
            ? "학습 자료를 분석하고 있습니다..."
            : "파일을 처리하고 있습니다..."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <Header title="학습 자료 입력" showBack />

      <div className="flex-1 px-5 py-6 flex flex-col gap-4">
        {error && (
          <div className="p-3 bg-red-50 text-red-600 text-sm rounded-xl">
            {error}
          </div>
        )}

        {/* PDF extracted text preview */}
        {pdfText && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4">
            <p className="text-sm font-medium text-green-700 mb-1">
              PDF 텍스트 추출 완료
            </p>
            <p className="text-xs text-green-600 line-clamp-3">
              {pdfText.substring(0, 200)}...
            </p>
          </div>
        )}

        {/* Input buttons */}
        {!pdfText && (
          <div className="flex flex-col gap-3">
            {/* Camera */}
            <button
              onClick={() => cameraInputRef.current?.click()}
              disabled={images.length >= maxImages}
              className="flex items-center gap-4 p-5 bg-white border-2 border-primary/20 rounded-2xl hover:border-primary/50 active:scale-[0.98] transition-all disabled:opacity-40"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center flex-shrink-0">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </div>
              <div className="text-left">
                <p className="font-semibold text-base">카메라로 촬영</p>
                <p className="text-sm text-muted">교재나 프린트물을 바로 촬영</p>
              </div>
            </button>

            {/* Gallery */}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={images.length >= maxImages}
              className="flex items-center gap-4 p-5 bg-white border-2 border-border rounded-2xl hover:border-primary/30 active:scale-[0.98] transition-all disabled:opacity-40"
            >
              <div className="w-12 h-12 rounded-xl bg-gray-50 text-gray-500 flex items-center justify-center flex-shrink-0">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </div>
              <div className="text-left">
                <p className="font-semibold text-base">갤러리 / 이미지 선택</p>
                <p className="text-sm text-muted">저장된 이미지에서 선택</p>
              </div>
            </button>

            {/* PDF */}
            <button
              onClick={() => pdfInputRef.current?.click()}
              className="flex items-center gap-4 p-5 bg-white border-2 border-border rounded-2xl hover:border-primary/30 active:scale-[0.98] transition-all"
            >
              <div className="w-12 h-12 rounded-xl bg-red-50 text-red-500 flex items-center justify-center flex-shrink-0">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <div className="text-left">
                <p className="font-semibold text-base">PDF 파일 업로드</p>
                <p className="text-sm text-muted">PDF 문서에서 텍스트 바로 추출</p>
              </div>
            </button>

            {/* Hidden inputs */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleImageFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleImageFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePdfFile(file);
                e.target.value = "";
              }}
            />
          </div>
        )}

        {/* Image count */}
        {!pdfText && images.length > 0 && (
          <p className="text-xs text-muted text-center">
            {images.length}/{maxImages} 촬영됨
          </p>
        )}

        {/* Preview thumbnails */}
        {previews.length > 0 && (
          <div className="flex gap-3 flex-wrap justify-center">
            {previews.map((src, i) => (
              <div key={i} className="relative">
                <img
                  src={src}
                  alt={`촬영 ${i + 1}`}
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
      </div>

      {/* Analyze button */}
      {(images.length > 0 || pdfText) && (
        <div className="sticky bottom-0 bg-white border-t border-border px-5 py-4">
          <Button size="lg" className="w-full" onClick={handleAnalyze}>
            {pdfText ? "분석하기" : `${images.length}장 분석하기`}
          </Button>
        </div>
      )}
    </div>
  );
}
