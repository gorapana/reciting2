'use client';

interface GeneratingOverlayProps {
  step: 'script' | 'audio';
  audioProgress?: { current: number; total: number };
}

export function GeneratingOverlay({ step, audioProgress }: GeneratingOverlayProps) {
  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col items-center justify-center gap-6 px-8">
      <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />

      <h2 className="text-xl font-semibold text-gray-900">
        대화를 만들고 있어요...
      </h2>

      <div className="w-full max-w-xs space-y-3">
        <div className="flex items-center gap-2">
          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
            step === 'script' ? 'bg-blue-600 text-white animate-pulse' : 'bg-green-500 text-white'
          }`}>
            {step === 'script' ? '1' : '\u2713'}
          </span>
          <span className={`text-sm ${step === 'script' ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
            스크립트 생성 {step !== 'script' && '완료'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
            step === 'audio' ? 'bg-blue-600 text-white animate-pulse' : 'bg-gray-200 text-gray-400'
          }`}>
            2
          </span>
          <span className={`text-sm ${step === 'audio' ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>
            오디오 생성
            {step === 'audio' && audioProgress && (
              <span className="ml-1 text-blue-600">
                {audioProgress.current} / {audioProgress.total}
              </span>
            )}
          </span>
        </div>

        {step === 'audio' && audioProgress && (
          <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-500"
              style={{ width: `${(audioProgress.current / audioProgress.total) * 100}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
