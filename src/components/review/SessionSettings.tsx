'use client';

interface SessionSettingsProps {
  mode: 'preview' | 'review';
  language: 'ko' | 'en';
  length: 'short' | 'detailed';
  onModeChange: (mode: 'preview' | 'review') => void;
  onLanguageChange: (lang: 'ko' | 'en') => void;
  onLengthChange: (length: 'short' | 'detailed') => void;
}

export function SessionSettings({
  mode, language, length,
  onModeChange, onLanguageChange, onLengthChange,
}: SessionSettingsProps) {
  return (
    <div className="space-y-4 px-4">
      <div>
        <label className="text-sm font-medium text-gray-700 mb-2 block">학습 목적</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onModeChange('preview')}
            className={`py-3 px-4 rounded-xl text-sm font-medium transition-colors ${
              mode === 'preview'
                ? 'bg-green-600 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            예습
            <span className="block text-xs mt-0.5 opacity-80">수업 전 미리 듣기</span>
          </button>
          <button
            onClick={() => onModeChange('review')}
            className={`py-3 px-4 rounded-xl text-sm font-medium transition-colors ${
              mode === 'review'
                ? 'bg-orange-600 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            복습
            <span className="block text-xs mt-0.5 opacity-80">수업 후 정리하기</span>
          </button>
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700 mb-2 block">대화 언어</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onLanguageChange('ko')}
            className={`py-2 px-4 rounded-xl text-sm font-medium transition-colors ${
              language === 'ko'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            한국어
          </button>
          <button
            onClick={() => onLanguageChange('en')}
            className={`py-2 px-4 rounded-xl text-sm font-medium transition-colors ${
              language === 'en'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            English
          </button>
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700 mb-2 block">대화 길이</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onLengthChange('short')}
            className={`py-2 px-4 rounded-xl text-sm font-medium transition-colors ${
              length === 'short'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            빠르게 (3-5분)
          </button>
          <button
            onClick={() => onLengthChange('detailed')}
            className={`py-2 px-4 rounded-xl text-sm font-medium transition-colors ${
              length === 'detailed'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            자세하게 (5-8분)
          </button>
        </div>
      </div>
    </div>
  );
}
