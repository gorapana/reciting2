'use client';

import { useState, useCallback } from 'react';
import { GenerateScriptRequest, GenerateScriptResponse, AudioSession, ConversationTurn } from '@/types/audio-session';
import { saveAudioBlobs } from '@/lib/audio-storage';
import { saveAudioSession } from '@/lib/storage';
import { generateId } from '@/lib/utils';

interface GenerationState {
  isGenerating: boolean;
  step: 'idle' | 'script' | 'audio' | 'done' | 'error';
  audioProgress: { current: number; total: number };
  error: string | null;
}

export function useAudioGeneration() {
  const [state, setState] = useState<GenerationState>({
    isGenerating: false,
    step: 'idle',
    audioProgress: { current: 0, total: 0 },
    error: null,
  });

  const generate = useCallback(async (
    req: GenerateScriptRequest & { sourceText: string },
  ): Promise<string | null> => {
    setState({ isGenerating: true, step: 'script', audioProgress: { current: 0, total: 0 }, error: null });

    try {
      // Step 1: Generate script
      const scriptRes = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: req.text,
          keyPoints: req.keyPoints,
          mode: req.mode,
          language: req.language,
          length: req.length,
        }),
      });

      if (!scriptRes.ok) {
        const err = await scriptRes.json();
        throw new Error(err.error || 'Script generation failed');
      }

      const script: GenerateScriptResponse = await scriptRes.json();

      // Step 2: Generate audio
      setState(s => ({
        ...s,
        step: 'audio',
        audioProgress: { current: 0, total: script.turns.length },
      }));

      const audioRes = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turns: script.turns, language: req.language }),
      });

      if (!audioRes.ok) {
        const err = await audioRes.json();
        throw new Error(err.error || 'Audio generation failed');
      }

      const audioData = await audioRes.json();

      // Convert base64 to Blobs
      const blobs: Blob[] = audioData.audioData.map((b64: string) => {
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        return new Blob([bytes], { type: 'audio/mpeg' });
      });

      // Compute actual duration for each blob via AudioContext
      const audioCtx = new AudioContext();
      const durations: number[] = [];
      for (const blob of blobs) {
        if (blob.size === 0) {
          durations.push(0);
          continue;
        }
        try {
          const arrayBuf = await blob.arrayBuffer();
          const decoded = await audioCtx.decodeAudioData(arrayBuf);
          durations.push(decoded.duration);
        } catch {
          durations.push(0);
        }
      }
      await audioCtx.close();

      // Calculate startTime for each turn using actual durations
      const turnsWithTiming: ConversationTurn[] = script.turns.map((turn, i) => {
        const startTime = durations.slice(0, i).reduce((sum, d) => sum + d, 0);
        return {
          ...turn,
          duration: durations[i] ?? 0,
          startTime,
        };
      });

      // Save session
      const sessionId = generateId();
      const totalDuration = durations.reduce((sum, d) => sum + d, 0);
      const session: AudioSession = {
        id: sessionId,
        title: script.title,
        sourceText: req.sourceText,
        keyPoints: req.keyPoints,
        mode: req.mode,
        language: req.language,
        length: req.length,
        script: turnsWithTiming,
        totalDuration,
        createdAt: new Date().toISOString(),
      };

      await saveAudioBlobs(sessionId, blobs);
      saveAudioSession(session);

      setState({ isGenerating: false, step: 'done', audioProgress: { current: script.turns.length, total: script.turns.length }, error: null });

      return sessionId;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Generation failed';
      setState({ isGenerating: false, step: 'error', audioProgress: { current: 0, total: 0 }, error: msg });
      return null;
    }
  }, []);

  return { ...state, generate };
}
