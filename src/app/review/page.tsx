'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/layout/Header';
import ContentSummary from '@/components/review/ContentSummary';
import EditableKeyPoints from '@/components/review/EditableKeyPoints';
import { SessionSettings } from '@/components/review/SessionSettings';
import { GeneratingOverlay } from '@/components/player/GeneratingOverlay';
import { useAudioGeneration } from '@/hooks/useAudioGeneration';
import { getActiveSessionData, clearActiveSessionData } from '@/lib/storage';
import { KeyPoint } from '@/types/session';
import { generateId } from '@/lib/utils';

export default function ReviewPage() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [summary, setSummary] = useState('');
  const [keyPoints, setKeyPoints] = useState<KeyPoint[]>([]);
  const [language, setLanguage] = useState<'ko' | 'en'>('ko');

  // Settings
  const [mode, setMode] = useState<'preview' | 'review'>('preview');
  const [convLanguage, setConvLanguage] = useState<'ko' | 'en'>('ko');
  const [length, setLength] = useState<'short' | 'detailed'>('short');

  const { isGenerating, step, audioProgress, error, generate } = useAudioGeneration();

  useEffect(() => {
    const data = getActiveSessionData();
    if (!data) {
      router.replace('/');
      return;
    }
    setText(data.text);
    setSummary(data.summary);
    // Convert string[] from storage to KeyPoint[] for EditableKeyPoints
    setKeyPoints(data.keyPoints.map((p) => ({
      id: generateId(),
      point: p,
      detail: '',
      covered: false,
    })));
    if (data.language === 'en') {
      setLanguage('en');
      setConvLanguage('en');
    }
  }, [router]);

  const handleGenerate = async () => {
    // Convert KeyPoint[] back to string[] for the generation API
    const pointStrings = keyPoints.map(kp => kp.point);
    const sessionId = await generate({
      text,
      keyPoints: pointStrings,
      mode,
      language: convLanguage,
      length,
      sourceText: text,
    });

    if (sessionId) {
      clearActiveSessionData();
      router.push(`/player?id=${sessionId}`);
    }
  };

  if (isGenerating) {
    return <GeneratingOverlay step={step === 'script' ? 'script' : 'audio'} audioProgress={audioProgress} />;
  }

  return (
    <div className="min-h-screen bg-white">
      <Header title="내용 확인" showBack />

      <div className="px-4 py-4 space-y-6">
        {/* Summary */}
        {summary && <ContentSummary summary={summary} originalText={text} />}

        {/* Editable key points */}
        <EditableKeyPoints
          keyPoints={keyPoints}
          onChange={setKeyPoints}
        />

        {/* Settings */}
        <SessionSettings
          mode={mode}
          language={convLanguage}
          length={length}
          onModeChange={setMode}
          onLanguageChange={setConvLanguage}
          onLengthChange={setLength}
        />

        {/* Error */}
        {error && (
          <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>
        )}

        {/* Generate button */}
        <button
          onClick={handleGenerate}
          disabled={isGenerating || keyPoints.length === 0}
          className="w-full py-4 bg-blue-600 text-white font-semibold rounded-xl text-lg active:scale-[0.98] transition-transform disabled:opacity-50"
        >
          대화 만들기
        </button>
      </div>
    </div>
  );
}
