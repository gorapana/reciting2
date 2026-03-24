'use client';

import { ConversationTurn } from '@/types/audio-session';

interface SubtitleDisplayProps {
  turn: ConversationTurn | null;
}

export function SubtitleDisplay({ turn }: SubtitleDisplayProps) {
  if (!turn) return null;

  const isHost1 = turn.speaker === 'host1';

  return (
    <div className="flex flex-col items-center gap-3 px-4 py-6 min-h-[160px] justify-center">
      <span className={`text-sm font-medium ${isHost1 ? 'text-blue-600' : 'text-purple-600'}`}>
        {isHost1 ? '호스트 1' : '호스트 2'}
      </span>

      <p className={`text-xl font-medium text-center leading-relaxed ${
        turn.mustMemorize
          ? 'text-red-700 bg-red-50 px-4 py-2 rounded-lg border border-red-200'
          : turn.isKeyPoint
          ? 'text-amber-700'
          : 'text-gray-900'
      }`}>
        {turn.text}
      </p>

      {turn.mustMemorize && (
        <span className="text-xs font-semibold text-red-600 bg-red-100 px-2 py-0.5 rounded-full">
          암기 필수
        </span>
      )}
      {turn.isKeyPoint && !turn.mustMemorize && (
        <span className="text-xs font-semibold text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
          핵심 포인트
        </span>
      )}
    </div>
  );
}
