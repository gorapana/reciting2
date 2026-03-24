'use client';

interface PlaybackControlsProps {
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  totalDuration: number;
  playbackRate: number;
  onTogglePlay: () => void;
  onSetPlaybackRate: (rate: number) => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const RATES = [0.75, 1, 1.25, 1.5];

export function PlaybackControls({
  isPlaying,
  progress,
  currentTime,
  totalDuration,
  playbackRate,
  onTogglePlay,
  onSetPlaybackRate,
}: PlaybackControlsProps) {
  return (
    <div className="px-4 py-4 space-y-3">
      <div className="w-full bg-gray-200 rounded-full h-1.5">
        <div
          className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500 w-12">{formatTime(currentTime)}</span>

        <button
          onClick={onTogglePlay}
          className="w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform"
        >
          {isPlaying ? (
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <rect x="5" y="3" width="4" height="14" rx="1" />
              <rect x="11" y="3" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path d="M6 3.5v13l11-6.5z" />
            </svg>
          )}
        </button>

        <span className="text-xs text-gray-500 w-12 text-right">{formatTime(totalDuration)}</span>
      </div>

      <div className="flex justify-center gap-2">
        {RATES.map((rate) => (
          <button
            key={rate}
            onClick={() => onSetPlaybackRate(rate)}
            className={`px-3 py-1 text-xs rounded-full transition-colors ${
              playbackRate === rate
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {rate}x
          </button>
        ))}
      </div>
    </div>
  );
}
