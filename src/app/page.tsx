"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Card from "@/components/ui/Card";
import { getAudioSessions } from "@/lib/storage";
import { formatDuration } from "@/lib/utils";
import { AudioSession } from "@/types/audio-session";

const modeBadge: Record<string, { label: string; color: string }> = {
  preview: { label: "예습", color: "bg-blue-100 text-blue-700" },
  review: { label: "복습", color: "bg-green-100 text-green-700" },
};

export default function Home() {
  const [sessions, setSessions] = useState<AudioSession[]>([]);

  useEffect(() => {
    setSessions(getAudioSessions().slice(0, 5));
  }, []);

  return (
    <main className="flex-1 flex flex-col">
      {/* Hero */}
      <div className="px-5 pt-12 pb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Reciting</h1>
        <p className="text-muted mt-2">
          학습 내용을 자기 말로 발화하며 인지하기
        </p>

        <Link
          href="/capture"
          className="inline-flex items-center justify-center gap-2 mt-6 px-8 py-4 bg-primary text-white font-semibold text-lg rounded-2xl hover:bg-primary-dark active:scale-[0.98] transition-all shadow-sm"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          학습 자료 입력하기
        </Link>
      </div>

      {/* Recent Audio Sessions */}
      {sessions.length > 0 && (
        <div className="px-5 pb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-muted uppercase tracking-wider">
              최근 세션
            </h2>
            <Link
              href="/history"
              className="text-sm text-primary hover:text-primary-dark"
            >
              모두 보기
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {sessions.map((session) => {
              const badge = modeBadge[session.mode] || modeBadge.preview;
              return (
                <Link key={session.id} href={`/player?id=${session.id}`}>
                  <Card hoverable className="py-3">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">
                          {session.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${badge.color}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-xs text-muted">
                            {formatDuration(Math.round(session.totalDuration))}
                          </span>
                        </div>
                      </div>
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="text-muted flex-shrink-0 ml-2"
                      >
                        <path d="M9 18l6-6-6-6" />
                      </svg>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}
