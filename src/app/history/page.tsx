"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/layout/Header";
import Card from "@/components/ui/Card";
import { getAudioSessions, deleteAudioSession } from "@/lib/storage";
import { deleteAudioBlobs } from "@/lib/audio-storage";
import { AudioSession } from "@/types/audio-session";
import { formatDate, formatDuration } from "@/lib/utils";

const modeLabels: Record<string, string> = {
  preview: "예습",
  review: "복습",
};

const modeColors: Record<string, string> = {
  preview: "bg-emerald-50 text-emerald-600",
  review: "bg-orange-50 text-orange-600",
};

const languageLabels: Record<string, string> = {
  ko: "한국어",
  en: "English",
};

export default function HistoryPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<AudioSession[]>([]);

  useEffect(() => {
    setSessions(getAudioSessions());
  }, []);

  const handleDelete = async (id: string) => {
    deleteAudioSession(id);
    await deleteAudioBlobs(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="flex-1 flex flex-col">
      <Header title="학습 이력" showBack />

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted">
            <svg
              className="w-12 h-12 mb-3"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm">아직 학습 기록이 없습니다</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {sessions.map((session) => (
              <Card key={session.id} className="relative">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${modeColors[session.mode]}`}
                      >
                        {modeLabels[session.mode]}
                      </span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-50 text-gray-600">
                        {languageLabels[session.language]}
                      </span>
                      <span className="text-xs text-muted">
                        {formatDate(new Date(session.createdAt).getTime())}
                      </span>
                    </div>
                    <p className="font-medium text-sm truncate">
                      {session.title}
                    </p>
                    <p className="text-xs text-muted mt-1">
                      {formatDuration(Math.round(session.totalDuration))}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => router.push(`/player?id=${session.id}`)}
                      className="text-xs font-medium px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors"
                    >
                      다시 듣기
                    </button>
                    <button
                      onClick={() => handleDelete(session.id)}
                      className="text-muted hover:text-red-500 transition-colors p-1"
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
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
