'use client';

import { useEffect, useRef } from 'react';
import { ConversationTurn } from '@/types/audio-session';

interface ScriptViewProps {
  turns: ConversationTurn[];
  currentIndex: number;
  onTurnClick: (index: number) => void;
}

export function ScriptView({ turns, currentIndex, onTurnClick }: ScriptViewProps) {
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [currentIndex]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
      <h3 className="text-sm font-semibold text-gray-500 mb-2">전체 스크립트</h3>
      {turns.map((turn, i) => {
        const isActive = i === currentIndex;
        const isHost1 = turn.speaker === 'host1';

        return (
          <div
            key={i}
            ref={isActive ? activeRef : undefined}
            onClick={() => onTurnClick(i)}
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              isActive
                ? 'bg-blue-50 border border-blue-200'
                : 'hover:bg-gray-50'
            }`}
          >
            <span className={`text-xs font-medium ${isHost1 ? 'text-blue-600' : 'text-purple-600'}`}>
              {isHost1 ? '호스트 1' : '호스트 2'}
            </span>
            <p className={`text-sm mt-0.5 ${
              isActive ? 'text-gray-900 font-medium' : 'text-gray-600'
            }`}>
              {turn.text}
              {turn.mustMemorize && <span className="ml-1 text-red-500">*</span>}
              {turn.isKeyPoint && !turn.mustMemorize && <span className="ml-1 text-amber-500">*</span>}
            </p>
          </div>
        );
      })}
    </div>
  );
}
