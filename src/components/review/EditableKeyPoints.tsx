"use client";

import { KeyPoint } from "@/types/content";
import { generateId } from "@/lib/utils";

interface EditableKeyPointsProps {
  keyPoints: KeyPoint[];
  onChange: (keyPoints: KeyPoint[]) => void;
}

export default function EditableKeyPoints({
  keyPoints,
  onChange,
}: EditableKeyPointsProps) {
  const updatePoint = (id: string, field: "point" | "detail", value: string) => {
    onChange(
      keyPoints.map((kp) => (kp.id === id ? { ...kp, [field]: value } : kp))
    );
  };

  const removePoint = (id: string) => {
    onChange(keyPoints.filter((kp) => kp.id !== id));
  };

  const addPoint = () => {
    onChange([
      ...keyPoints,
      {
        id: generateId(),
        point: "",
        detail: "",
        covered: false,
      },
    ]);
  };

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium text-muted uppercase tracking-wider">
        핵심 포인트 ({keyPoints.length}개)
      </h3>

      {keyPoints.map((kp, i) => (
        <div
          key={kp.id}
          className="bg-white border border-border rounded-xl p-4 flex gap-3"
        >
          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center mt-0.5">
            {i + 1}
          </span>
          <div className="flex-1 flex flex-col gap-2">
            <input
              type="text"
              value={kp.point}
              onChange={(e) => updatePoint(kp.id, "point", e.target.value)}
              placeholder="핵심 내용"
              className="text-sm font-medium bg-transparent border-none outline-none placeholder:text-muted/50"
            />
            <input
              type="text"
              value={kp.detail}
              onChange={(e) => updatePoint(kp.id, "detail", e.target.value)}
              placeholder="세부 설명 (선택)"
              className="text-xs text-muted bg-transparent border-none outline-none placeholder:text-muted/30"
            />
          </div>
          <button
            onClick={() => removePoint(kp.id)}
            className="flex-shrink-0 text-muted hover:text-red-500 transition-colors"
            aria-label="삭제"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}

      <button
        onClick={addPoint}
        className="border-2 border-dashed border-border rounded-xl p-3 text-sm text-muted hover:text-primary hover:border-primary/30 transition-colors"
      >
        + 포인트 추가
      </button>
    </div>
  );
}
