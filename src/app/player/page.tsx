'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAudioPlayer } from '@/hooks/useAudioPlayer';
import { getAudioBlobs } from '@/lib/audio-storage';
import { getAudioSessions } from '@/lib/storage';
import { AudioSession } from '@/types/audio-session';
import { SubtitleDisplay } from '@/components/player/SubtitleDisplay';
import { PlaybackControls } from '@/components/player/PlaybackControls';
import { ScriptView } from '@/components/player/ScriptView';
import Header from '@/components/layout/Header';

function PlayerContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = searchParams.get('id');

  const [session, setSession] = useState<AudioSession | null>(null);
  const [audioBlobs, setAudioBlobs] = useState<Blob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) {
      router.replace('/');
      return;
    }

    const sessions = getAudioSessions();
    const found = sessions.find(s => s.id === sessionId);
    if (!found) {
      setError('세션을 찾을 수 없습니다');
      setLoading(false);
      return;
    }

    setSession(found);

    getAudioBlobs(sessionId)
      .then(blobs => {
        setAudioBlobs(blobs);
        setLoading(false);
      })
      .catch(() => {
        setError('오디오를 불러올 수 없습니다');
        setLoading(false);
      });
  }, [sessionId, router]);

  const player = useAudioPlayer({
    script: session?.script ?? [],
    audioBlobs,
    onComplete: () => {},
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4 px-4">
        <p className="text-gray-600">{error ?? '오류가 발생했습니다'}</p>
        <button onClick={() => router.push('/')} className="text-blue-600 underline">
          홈으로 돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-white">
      <Header
        title={session.title}
        showBack
      />

      {/* Mode badge */}
      <div className="px-4 pb-2">
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
          session.mode === 'preview'
            ? 'bg-green-100 text-green-700'
            : 'bg-orange-100 text-orange-700'
        }`}>
          {session.mode === 'preview' ? '예습' : '복습'}
        </span>
      </div>

      {/* Subtitle area */}
      <SubtitleDisplay turn={player.currentTurn} />

      {/* Script scroll view */}
      <ScriptView
        turns={session.script}
        currentIndex={player.currentIndex}
        onTurnClick={player.seekToTurn}
      />

      {/* Playback controls (fixed bottom) */}
      <div className="border-t border-gray-100">
        <PlaybackControls
          isPlaying={player.isPlaying}
          progress={player.progress}
          currentTime={player.currentTime}
          totalDuration={player.totalDuration}
          playbackRate={player.playbackRate}
          onTogglePlay={player.togglePlay}
          onSetPlaybackRate={player.setPlaybackRate}
        />
      </div>
    </div>
  );
}

export default function PlayerPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    }>
      <PlayerContent />
    </Suspense>
  );
}
