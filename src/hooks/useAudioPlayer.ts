'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { ConversationTurn } from '@/types/audio-session';

interface UseAudioPlayerProps {
  script: ConversationTurn[];
  audioBlobs: Blob[];
  onComplete?: () => void;
}

interface UseAudioPlayerReturn {
  currentIndex: number;
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  totalDuration: number;
  playbackRate: number;
  currentTurn: ConversationTurn | null;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seekToTurn: (index: number) => void;
  setPlaybackRate: (rate: number) => void;
}

export function useAudioPlayer({
  script,
  audioBlobs,
  onComplete,
}: UseAudioPlayerProps): UseAudioPlayerReturn {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const playbackRateRef = useRef(1); // ref to avoid stale closure in playTurn

  const totalDuration = script.reduce((sum, t) => sum + (t.duration ?? 0), 0);

  const cleanupUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  const playTurn = useCallback((index: number) => {
    if (index >= script.length || !audioBlobs[index]) {
      setIsPlaying(false);
      onComplete?.();
      return;
    }

    cleanupUrl();

    const blob = audioBlobs[index];
    if (blob.size === 0) {
      setCurrentIndex(index + 1);
      playTurn(index + 1);
      return;
    }

    const url = URL.createObjectURL(blob);
    urlRef.current = url;

    const audio = new Audio(url);
    audio.playbackRate = playbackRateRef.current;
    audioRef.current = audio;

    audio.onended = () => {
      const nextIndex = index + 1;
      if (nextIndex < script.length) {
        setCurrentIndex(nextIndex);
        playTurn(nextIndex);
      } else {
        setIsPlaying(false);
        onComplete?.();
      }
    };

    audio.ontimeupdate = () => {
      const turnStart = script.slice(0, index).reduce((sum, t) => sum + (t.duration ?? 0), 0);
      setCurrentTime(turnStart + audio.currentTime);
    };

    audio.play().catch(() => setIsPlaying(false));
  }, [script, audioBlobs, onComplete, cleanupUrl]);

  const play = useCallback(() => {
    setIsPlaying(true);
    playTurn(currentIndex);
  }, [currentIndex, playTurn]);

  const pause = useCallback(() => {
    setIsPlaying(false);
    audioRef.current?.pause();
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      if (audioRef.current?.paused && audioRef.current.src) {
        audioRef.current.play();
        setIsPlaying(true);
      } else {
        play();
      }
    }
  }, [isPlaying, play, pause]);

  const seekToTurn = useCallback((index: number) => {
    if (index < 0 || index >= script.length) return;
    audioRef.current?.pause();
    cleanupUrl();
    setCurrentIndex(index);
    if (isPlaying) {
      playTurn(index);
    }
  }, [script.length, isPlaying, playTurn, cleanupUrl]);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    playbackRateRef.current = rate;
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      cleanupUrl();
    };
  }, [cleanupUrl]);

  const progress = totalDuration > 0 ? currentTime / totalDuration : 0;

  return {
    currentIndex,
    isPlaying,
    progress,
    currentTime,
    totalDuration,
    playbackRate,
    currentTurn: script[currentIndex] ?? null,
    play,
    pause,
    togglePlay,
    seekToTurn,
    setPlaybackRate,
  };
}
