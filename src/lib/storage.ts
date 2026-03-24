import { AudioSession } from '@/types/audio-session';

const SESSIONS_KEY = 'reciting2_audio_sessions';

export function getAudioSessions(): AudioSession[] {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(SESSIONS_KEY);
  return data ? JSON.parse(data) : [];
}

export function saveAudioSession(session: AudioSession): void {
  const sessions = getAudioSessions();
  const idx = sessions.findIndex(s => s.id === session.id);
  if (idx >= 0) {
    sessions[idx] = session;
  } else {
    sessions.unshift(session);
  }
  // Keep max 10 sessions
  const trimmed = sessions.slice(0, 10);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(trimmed));

  // Clean up orphaned audio blobs in IndexedDB for removed sessions
  import('@/lib/audio-storage').then(({ cleanupOldAudio }) => {
    cleanupOldAudio(trimmed.map(s => s.id));
  });
}

export function deleteAudioSession(id: string): void {
  const sessions = getAudioSessions().filter(s => s.id !== id);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

export function getActiveSessionData(): { text: string; keyPoints: string[]; summary: string; language: string } | null {
  if (typeof window === 'undefined') return null;
  const data = sessionStorage.getItem('reciting2_active_session');
  return data ? JSON.parse(data) : null;
}

export function setActiveSessionData(data: { text: string; keyPoints: string[]; summary: string; language: string }): void {
  sessionStorage.setItem('reciting2_active_session', JSON.stringify(data));
}

export function clearActiveSessionData(): void {
  sessionStorage.removeItem('reciting2_active_session');
}
