"use client";

import { useState } from "react";

export default function ContentSummary({
  originalText,
  summary,
}: {
  originalText: string;
  summary: string;
}) {
  const [showOriginal, setShowOriginal] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      {/* Summary */}
      <div className="bg-blue-50 rounded-xl p-4">
        <h3 className="text-sm font-medium text-blue-700 mb-2">AI 요약</h3>
        <p className="text-sm text-blue-900 leading-relaxed">{summary}</p>
      </div>

      {/* Original text toggle */}
      <button
        onClick={() => setShowOriginal(!showOriginal)}
        className="flex items-center gap-2 text-sm text-muted hover:text-foreground transition-colors"
      >
        <svg
          className={`w-4 h-4 transition-transform ${showOriginal ? "rotate-90" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M9 18l6-6-6-6" />
        </svg>
        원본 텍스트 {showOriginal ? "접기" : "보기"}
      </button>

      {showOriginal && (
        <div className="bg-card rounded-xl p-4 max-h-60 overflow-y-auto">
          <p className="text-sm whitespace-pre-wrap leading-relaxed">
            {originalText}
          </p>
        </div>
      )}
    </div>
  );
}
