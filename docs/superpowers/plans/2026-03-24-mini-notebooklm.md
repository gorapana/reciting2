# Mini NotebookLM Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pivot Reciting2 from real-time voice agent to podcast-style audio generation — students input 1-2 pages, get a two-person conversation audio for preview/review.

**Architecture:** Single LLM call generates a full conversation script (JSON), then ElevenLabs TTS REST API produces audio per turn. Audio stored in IndexedDB, metadata in localStorage. Player page plays segments sequentially with subtitle sync.

**Tech Stack:** Next.js 14+ (App Router), OpenRouter (Gemini 2.5 Flash), ElevenLabs TTS REST API, IndexedDB, Tailwind CSS v4

**Spec:** `docs/superpowers/specs/2026-03-24-mini-notebooklm-design.md`

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `src/types/audio-session.ts` | Type definitions for the new audio session model |
| `src/lib/script-prompts.ts` | LLM prompts for script generation (preview/review) |
| `src/lib/audio-storage.ts` | IndexedDB utility for audio blob storage |
| `src/app/api/generate-script/route.ts` | API: LLM generates conversation script JSON |
| `src/app/api/generate-audio/route.ts` | API: ElevenLabs TTS per turn, returns metadata |
| `src/hooks/useAudioPlayer.ts` | Hook: sequential audio playback with subtitle sync |
| `src/hooks/useAudioGeneration.ts` | Hook: orchestrate script+audio generation with progress |
| `src/app/player/page.tsx` | Audio player page |
| `src/components/player/SubtitleDisplay.tsx` | Current turn subtitle with key point highlighting |
| `src/components/player/PlaybackControls.tsx` | Play/pause, progress bar, speed control |
| `src/components/player/ScriptView.tsx` | Full scrollable script with current turn highlight |
| `src/components/player/GeneratingOverlay.tsx` | Generation progress UI |
| `src/components/review/SessionSettings.tsx` | Mode (preview/review), language, length selector |

### Modified Files
| File | Changes |
|------|---------|
| `src/app/page.tsx` | Remove mode selector, simplify to single CTA |
| `src/app/capture/page.tsx` | Remove mode routing, always go to `/review` |
| `src/app/review/page.tsx` | Add settings UI, add generation flow, route to `/player` |
| `src/app/history/page.tsx` | Display AudioSession records, replay action |
| `src/lib/storage.ts` | Add AudioSession CRUD, remove old session types |
| `src/app/api/extract-and-summarize/route.ts` | Remove `agentSystemPrompt` from response |
| `package.json` | Remove `@elevenlabs/react`, `@elevenlabs/client`, `@anthropic-ai/sdk` |

### Deleted Files
| File | Reason |
|------|--------|
| `src/hooks/useVoiceSession.ts` | Replaced by useAudioPlayer |
| `src/hooks/useContentExtraction.ts` | Unused (extract-and-summarize handles it) |
| `src/app/session/page.tsx` | Replaced by /player |
| `src/app/vocab/page.tsx` | Mode removed |
| `src/app/vocab/session/page.tsx` | Mode removed |
| `src/app/reading/page.tsx` | Mode removed |
| `src/app/reading/session/page.tsx` | Mode removed |
| `src/app/api/signed-url/route.ts` | No more agent WebSocket |
| `src/app/api/evaluate/route.ts` | No more session evaluation |
| `src/app/api/vocab-parse/route.ts` | Mode removed |
| `src/app/api/extract/route.ts` | Merged into extract-and-summarize |
| `src/app/api/summarize/route.ts` | Merged into extract-and-summarize |
| `src/lib/prompts.ts` | Replaced by script-prompts.ts |
| `src/components/session/*` | Replaced by player components |
| `src/components/vocab/*` | Mode removed |
| `src/components/layout/ModeSelector.tsx` | No more mode selection |
| `src/hooks/useSessionHistory.ts` | Replaced by direct getAudioSessions/deleteAudioSession calls |
| `src/types/session.ts` | Replaced by audio-session.ts |
| `server.mjs` | No more HTTPS needed |

---

## Task 1: Types and Audio Storage Foundation

**Files:**
- Create: `src/types/audio-session.ts`
- Create: `src/lib/audio-storage.ts`
- Modify: `src/lib/storage.ts`

- [ ] **Step 1: Create audio session types**

Create `src/types/audio-session.ts`:
```typescript
export interface ConversationTurn {
  speaker: 'host1' | 'host2';
  text: string;
  isKeyPoint?: boolean;
  mustMemorize?: boolean;
  duration?: number;    // filled after TTS generation (seconds)
  startTime?: number;   // cumulative start time (seconds)
}

export interface GenerateScriptRequest {
  text: string;
  keyPoints: string[];
  mode: 'preview' | 'review';
  language: 'ko' | 'en';
  length: 'short' | 'detailed';
}

export interface GenerateScriptResponse {
  title: string;
  turns: ConversationTurn[];
}

export interface AudioSegmentMeta {
  index: number;
  speaker: 'host1' | 'host2';
  duration: number;
}

export interface GenerateAudioResponse {
  audioSegments: AudioSegmentMeta[];
  totalDuration: number;
}

export interface AudioSession {
  id: string;
  title: string;
  sourceText: string;
  keyPoints: string[];
  mode: 'preview' | 'review';
  language: 'ko' | 'en';
  length: 'short' | 'detailed';
  script: ConversationTurn[];
  totalDuration: number;
  createdAt: string;
}
```

- [ ] **Step 2: Create IndexedDB audio storage utility**

Create `src/lib/audio-storage.ts`:
```typescript
const DB_NAME = 'reciting2-audio';
const DB_VERSION = 1;
const STORE_NAME = 'audio-blobs';
const MAX_SESSIONS = 10;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioBlobs(sessionId: string, blobs: Blob[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  for (let i = 0; i < blobs.length; i++) {
    store.put(blobs[i], `${sessionId}-${i}`);
  }
  store.put(blobs.length, `${sessionId}-count`);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAudioBlobs(sessionId: string): Promise<Blob[]> {
  const db = await openDB();
  // First transaction: get count
  const count = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(`${sessionId}-count`);
    req.onsuccess = () => resolve(req.result ?? 0);
    req.onerror = () => reject(req.error);
  });
  // Second transaction: issue all get requests synchronously, then await tx completion
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const results: Blob[] = new Array(count);
    for (let i = 0; i < count; i++) {
      const req = store.get(`${sessionId}-${i}`);
      req.onsuccess = () => { results[i] = req.result; };
    }
    tx.oncomplete = () => resolve(results);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteAudioBlobs(sessionId: string): Promise<void> {
  const db = await openDB();
  // First transaction: get count
  const count = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(`${sessionId}-count`);
    req.onsuccess = () => resolve(req.result ?? 0);
    req.onerror = () => reject(req.error);
  });
  // Second transaction: issue all deletes synchronously
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (let i = 0; i < count; i++) {
      store.delete(`${sessionId}-${i}`);
    }
    store.delete(`${sessionId}-count`);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function cleanupOldAudio(currentSessionIds: string[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);

  const allKeysReq = store.getAllKeys();
  const allKeys: IDBValidKey[] = await new Promise((resolve, reject) => {
    allKeysReq.onsuccess = () => resolve(allKeysReq.result);
    allKeysReq.onerror = () => reject(allKeysReq.error);
  });

  const orphanPrefixes = new Set<string>();
  for (const key of allKeys) {
    const keyStr = String(key);
    const prefix = keyStr.replace(/-\d+$|-count$/, '');
    if (!currentSessionIds.includes(prefix)) {
      orphanPrefixes.add(prefix);
    }
  }

  for (const key of allKeys) {
    const keyStr = String(key);
    const prefix = keyStr.replace(/-\d+$|-count$/, '');
    if (orphanPrefixes.has(prefix)) {
      store.delete(key);
    }
  }

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
```

- [ ] **Step 3: Update storage.ts for AudioSession**

Replace session CRUD in `src/lib/storage.ts` to work with `AudioSession` type. Keep `getPreferences`, remove old `SessionRecord` functions. Add:
```typescript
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
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`
Expected: May show errors from files not yet modified — that's fine. New files should have no errors.

- [ ] **Step 5: Commit**

```bash
git add src/types/audio-session.ts src/lib/audio-storage.ts src/lib/storage.ts
git commit -m "feat: add audio session types and IndexedDB storage"
```

---

## Task 2: Script Generation API

**Files:**
- Create: `src/lib/script-prompts.ts`
- Create: `src/app/api/generate-script/route.ts`

- [ ] **Step 1: Create script generation prompts**

Create `src/lib/script-prompts.ts`:
```typescript
import { GenerateScriptRequest } from '@/types/audio-session';

export function buildScriptPrompt(req: GenerateScriptRequest): string {
  const { mode, language, length } = req;

  const turnCount = length === 'short' ? '10-15' : '20-30';
  const lang = language === 'ko' ? '한국어' : 'English';

  const modeInstructions = mode === 'preview'
    ? `This is a PREVIEW conversation — the student hasn't learned this yet.
Tone: Excited, curious, inviting. "This is really interesting, let me tell you about..."
Focus: Introduce concepts, explain WHY they matter, hint at what to pay attention to in class.
Ending: "When you study this in class, pay close attention to...!"`
    : `This is a REVIEW conversation — the student already learned this in class.
Tone: Organized, reinforcing, encouraging. "Let's go over what we learned..."
Focus: Summarize key points, clarify common confusions, provide memory tips.
Ending: "If you remember these key points, you've got this!"`;

  return `You are a podcast script writer creating an educational conversation between two hosts.

## Task
Generate a natural, engaging ${lang} conversation between Host1 and Host2 about the study material below. The conversation must have ${turnCount} turns.

## Mode
${modeInstructions}

## CRITICAL: Key Point Emphasis Rules
You MUST use these 5 techniques to highlight important content:

1. **REPETITION**: When Host1 explains something important, Host2 MUST rephrase it as a confirming question.
   Example: Host1 explains → Host2: "Wait, so you're saying X is actually Y?"

2. **EXPLICIT SIGNALS**: Use phrases like:
   - "${language === 'ko' ? '이건 꼭 기억해야 해' : 'You absolutely need to remember this'}"
   - "${language === 'ko' ? '시험에 나올 만한 부분인데' : 'This is the kind of thing that shows up on tests'}"

3. **CONTRAST/MISCONCEPTIONS**: Correct common mistakes:
   - "${language === 'ko' ? '많은 사람들이 X라고 착각하는데, 실제로는 Y야' : 'A lot of people think X, but actually it\'s Y'}"

4. **MEMORY TRICKS**: Create mnemonics or associations for must-memorize content:
   - "${language === 'ko' ? '이거 외우는 방법이 있는데...' : 'Here\'s a trick to remember this...'}"

5. **CLOSING SUMMARY**: End with "The 3 key things to remember are..."

## Key Point Marking Rules
- Set "isKeyPoint": true for turns that explain a core concept from the key points list
- Set "mustMemorize": true for turns that contain facts, formulas, definitions, or dates that must be memorized
- A single turn can have both flags

## Output Format
Return ONLY valid JSON (no markdown, no code fences):
{
  "title": "Short descriptive title for this conversation",
  "turns": [
    { "speaker": "host1", "text": "...", "isKeyPoint": false, "mustMemorize": false },
    { "speaker": "host2", "text": "...", "isKeyPoint": true, "mustMemorize": false },
    ...
  ]
}

## Study Material
${req.text}

## Key Points to Cover
${req.keyPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

Generate the conversation now.`;
}
```

- [ ] **Step 2: Create generate-script API route**

Create `src/app/api/generate-script/route.ts`:
```typescript
import { NextRequest, NextResponse } from 'next/server';
import openrouter from '@/lib/anthropic';
import { buildScriptPrompt } from '@/lib/script-prompts';
import { GenerateScriptRequest, GenerateScriptResponse } from '@/types/audio-session';

export async function POST(request: NextRequest) {
  try {
    const body: GenerateScriptRequest = await request.json();
    const { text, keyPoints, mode, language, length } = body;

    if (!text || !keyPoints?.length) {
      return NextResponse.json({ error: 'Missing text or keyPoints' }, { status: 400 });
    }

    const prompt = buildScriptPrompt({ text, keyPoints, mode, language, length });

    const completion = await openrouter.chat.completions.create({
      model: 'google/gemini-2.5-flash',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.8,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json({ error: 'No response from LLM' }, { status: 500 });
    }

    let script: GenerateScriptResponse;
    try {
      script = JSON.parse(content);
    } catch {
      // Retry once if JSON parsing fails
      const retry = await openrouter.chat.completions.create({
        model: 'google/gemini-2.5-flash',
        messages: [{ role: 'user', content: prompt + '\n\nPREVIOUS ATTEMPT HAD INVALID JSON. Return ONLY valid JSON.' }],
        response_format: { type: 'json_object' },
        temperature: 0.5,
      });
      const retryContent = retry.choices[0]?.message?.content;
      if (!retryContent) {
        return NextResponse.json({ error: 'Failed to generate script' }, { status: 500 });
      }
      script = JSON.parse(retryContent);
    }

    // Validate structure
    if (!script.title || !Array.isArray(script.turns) || script.turns.length === 0) {
      return NextResponse.json({ error: 'Invalid script structure' }, { status: 500 });
    }

    return NextResponse.json(script);
  } catch (error) {
    console.error('generate-script error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Script generation failed' },
      { status: 500 }
    );
  }
}
```

- [ ] **Step 3: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 4: Commit**

```bash
git add src/lib/script-prompts.ts src/app/api/generate-script/route.ts
git commit -m "feat: add conversation script generation API"
```

---

## Task 3: Audio Generation API

**Files:**
- Create: `src/app/api/generate-audio/route.ts`

- [ ] **Step 1: Create generate-audio API route**

Create `src/app/api/generate-audio/route.ts`.

**Important:** Next.js App Router default response limit may be too small for base64 audio payloads (~3-5MB for 30 turns). Add to `next.config.ts` if needed:
```typescript
// next.config.ts — increase API body size limit
experimental: { serverActions: { bodySizeLimit: '10mb' } }
```

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { ConversationTurn, AudioSegmentMeta } from '@/types/audio-session';

// Voice IDs will be selected from ElevenLabs library
// Placeholders — replace with actual Korean/English voice pairs
const VOICE_MAP = {
  ko: {
    host1: 'XB0fDUnXU5powFXDhCwa',  // Korean female
    host2: 'pqHfZKP75CvOlQylNhV4',  // Korean male
  },
  en: {
    host1: 'EXAVITQu4vr4xnSDxMaL',  // English female (Bella)
    host2: '29vD33N1CtxCmqQRPOHJ',  // English male (Drew)
  },
};

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY!;
const MODEL_ID = 'eleven_multilingual_v2';
const CONCURRENCY = 3;

async function generateTurnAudio(
  text: string,
  voiceId: string,
): Promise<{ audio: ArrayBuffer; duration: number }> {
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: {
      'xi-api-key': ELEVENLABS_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text,
      model_id: MODEL_ID,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0.3,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs TTS failed: ${response.status} ${response.statusText}`);
  }

  const audio = await response.arrayBuffer();
  // Duration will be computed client-side via AudioContext.decodeAudioData
  // Server returns 0 as placeholder; client fills in actual duration
  return { audio, duration: 0 };
}

async function processInBatches(
  turns: ConversationTurn[],
  language: 'ko' | 'en',
): Promise<{ blobs: Buffer[]; segments: AudioSegmentMeta[] }> {
  const voices = VOICE_MAP[language];
  const blobs: Buffer[] = [];
  const segments: AudioSegmentMeta[] = [];

  for (let i = 0; i < turns.length; i += CONCURRENCY) {
    const batch = turns.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map(async (turn, batchIdx) => {
        const globalIdx = i + batchIdx;
        const voiceId = turn.speaker === 'host1' ? voices.host1 : voices.host2;

        try {
          return await generateTurnAudio(turn.text, voiceId);
        } catch {
          // Retry once
          return await generateTurnAudio(turn.text, voiceId);
        }
      }),
    );

    for (let j = 0; j < results.length; j++) {
      const globalIdx = i + j;
      const result = results[j];

      if (result.status === 'fulfilled') {
        blobs.push(Buffer.from(result.value.audio));
        segments.push({
          index: globalIdx,
          speaker: turns[globalIdx].speaker,
          duration: result.value.duration,
        });
      } else {
        // Skip failed turn, push silent placeholder
        blobs.push(Buffer.alloc(0));
        segments.push({
          index: globalIdx,
          speaker: turns[globalIdx].speaker,
          duration: 0,
        });
      }
    }
  }

  return { blobs, segments };
}

export async function POST(request: NextRequest) {
  try {
    const { turns, language } = await request.json() as {
      turns: ConversationTurn[];
      language: 'ko' | 'en';
    };

    if (!turns?.length) {
      return NextResponse.json({ error: 'No turns provided' }, { status: 400 });
    }

    const { blobs, segments } = await processInBatches(turns, language);

    // Calculate cumulative startTime
    let cumulative = 0;
    for (const seg of segments) {
      seg.duration = seg.duration;
      cumulative += seg.duration;
    }

    const totalDuration = segments.reduce((sum, s) => sum + s.duration, 0);

    // Return audio as multipart: metadata JSON + binary blobs
    // For simplicity, encode each blob as base64 in JSON
    // Client will convert to Blob and store in IndexedDB
    const audioData = blobs.map(b => b.toString('base64'));

    return NextResponse.json({
      audioSegments: segments,
      audioData,  // base64 strings, client converts to Blob for IndexedDB
      totalDuration,
    });
  } catch (error) {
    console.error('generate-audio error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Audio generation failed' },
      { status: 500 }
    );
  }
}
```

- [ ] **Step 2: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 3: Commit**

```bash
git add src/app/api/generate-audio/route.ts
git commit -m "feat: add TTS audio generation API with batch processing"
```

---

## Task 4: Audio Player Hook

**Files:**
- Create: `src/hooks/useAudioPlayer.ts`

- [ ] **Step 1: Create useAudioPlayer hook**

Create `src/hooks/useAudioPlayer.ts`:
```typescript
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
  progress: number;          // 0-1 overall progress
  currentTime: number;       // current time in seconds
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
      // Skip empty/failed turns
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

  // Cleanup on unmount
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
```

- [ ] **Step 2: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useAudioPlayer.ts
git commit -m "feat: add audio player hook with sequential playback"
```

---

## Task 5: Player UI Components

**Files:**
- Create: `src/components/player/SubtitleDisplay.tsx`
- Create: `src/components/player/PlaybackControls.tsx`
- Create: `src/components/player/ScriptView.tsx`
- Create: `src/components/player/GeneratingOverlay.tsx`

- [ ] **Step 1: Create SubtitleDisplay component**

Create `src/components/player/SubtitleDisplay.tsx`:
```typescript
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
```

- [ ] **Step 2: Create PlaybackControls component**

Create `src/components/player/PlaybackControls.tsx`:
```typescript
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
      {/* Progress bar */}
      <div className="w-full bg-gray-200 rounded-full h-1.5">
        <div
          className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      {/* Time + controls */}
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

      {/* Speed controls */}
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
```

- [ ] **Step 3: Create ScriptView component**

Create `src/components/player/ScriptView.tsx`:
```typescript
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
```

- [ ] **Step 4: Create GeneratingOverlay component**

Create `src/components/player/GeneratingOverlay.tsx`:
```typescript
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
            {step === 'script' ? '1' : '✓'}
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
```

- [ ] **Step 5: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 6: Commit**

```bash
git add src/components/player/
git commit -m "feat: add player UI components (subtitle, controls, script, overlay)"
```

---

## Task 6: Player Page

**Files:**
- Create: `src/app/player/page.tsx`

- [ ] **Step 1: Create player page**

Create `src/app/player/page.tsx`:
```typescript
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
```

- [ ] **Step 2: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 3: Commit**

```bash
git add src/app/player/page.tsx
git commit -m "feat: add audio player page"
```

---

## Task 7: Review Page Overhaul (Settings + Generation)

**Files:**
- Create: `src/components/review/SessionSettings.tsx`
- Create: `src/hooks/useAudioGeneration.ts`
- Modify: `src/app/review/page.tsx`

- [ ] **Step 1: Create SessionSettings component**

Create `src/components/review/SessionSettings.tsx`:
```typescript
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
      {/* Mode */}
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

      {/* Language */}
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

      {/* Length */}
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
```

- [ ] **Step 2: Create useAudioGeneration hook**

Create `src/hooks/useAudioGeneration.ts`:
```typescript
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
      const session: AudioSession = {
        id: sessionId,
        title: script.title,
        sourceText: req.sourceText,
        keyPoints: req.keyPoints,
        mode: req.mode,
        language: req.language,
        length: req.length,
        script: turnsWithTiming,
        totalDuration: audioData.totalDuration,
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
```

- [ ] **Step 3: Rewrite review page**

Rewrite `src/app/review/page.tsx` completely:

```typescript
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/layout/Header';
import { ContentSummary } from '@/components/review/ContentSummary';
import { EditableKeyPoints } from '@/components/review/EditableKeyPoints';
import { SessionSettings } from '@/components/review/SessionSettings';
import { GeneratingOverlay } from '@/components/player/GeneratingOverlay';
import { useAudioGeneration } from '@/hooks/useAudioGeneration';
import { getActiveSessionData, clearActiveSessionData } from '@/lib/storage';

export default function ReviewPage() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [summary, setSummary] = useState('');
  const [keyPoints, setKeyPoints] = useState<string[]>([]);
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
    setKeyPoints(data.keyPoints);
    if (data.language === 'en') {
      setLanguage('en');
      setConvLanguage('en');
    }
  }, [router]);

  const handleGenerate = async () => {
    const sessionId = await generate({
      text,
      keyPoints,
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
          keyPoints={keyPoints.map((p, i) => ({ id: String(i), point: p, detail: '', covered: false }))}
          onUpdate={(updated) => setKeyPoints(updated.map(kp => kp.point))}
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
```

Note: `EditableKeyPoints` currently expects `KeyPoint[]` (objects with `id`, `point`, `detail`, `covered`). We bridge by mapping `string[]` → `KeyPoint[]` for the component, then mapping back to `string[]` on update. This avoids rewriting the component.

- [ ] **Step 4: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 5: Commit**

```bash
git add src/components/review/SessionSettings.tsx src/hooks/useAudioGeneration.ts src/app/review/page.tsx
git commit -m "feat: overhaul review page with settings and generation flow"
```

---

## Task 8: Simplify Home and Capture Pages

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/app/capture/page.tsx`

- [ ] **Step 1: Simplify home page**

Rewrite `src/app/page.tsx`:
- Remove ModeSelector (3 learning modes)
- Single hero CTA: "학습 자료 입력하기" → links to `/capture`
- Show recent audio sessions (from `getAudioSessions()`) with title, mode badge, duration
- Each session links to `/player?id={sessionId}`
- Link to `/history` for full list

- [ ] **Step 2: Simplify capture page**

Modify `src/app/capture/page.tsx`. Key changes:

1. Remove `mode` from URL search params (line ~19). No more `?mode=recite|vocab|reading`.
2. Replace the entire `handleAnalyze` function (lines ~88-142) with:

```typescript
const handleAnalyze = async () => {
  setIsAnalyzing(true);
  setError(null);

  try {
    let inputText = pdfText;
    let inputImages = images;

    // Choose path: PDF text or images
    const body = inputText
      ? { text: inputText }
      : { images: inputImages };

    const res = await fetch('/api/extract-and-summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error('분석에 실패했습니다');
    const data = await res.json();

    // Store in sessionStorage using new contract
    // keyPoints from API are KeyPoint[] objects — extract .point strings
    const keyPointStrings = data.keyPoints.map((kp: { point: string }) => kp.point);
    setActiveSessionData({
      text: data.text,
      keyPoints: keyPointStrings,
      summary: data.summary,
      language: data.language || 'ko',
    });

    // Always route to /review (single flow)
    router.push('/review');
  } catch (err) {
    setError(err instanceof Error ? err.message : '오류가 발생했습니다');
  } finally {
    setIsAnalyzing(false);
  }
};
```

3. Add import at top: `import { setActiveSessionData } from '@/lib/storage';`
4. Remove all mode-specific routing (lines ~130-136 old code)
5. Remove `ModeSelector` usage if present

- [ ] **Step 3: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 4: Commit**

```bash
git add src/app/page.tsx src/app/capture/page.tsx
git commit -m "feat: simplify home and capture pages for single flow"
```

---

## Task 9: Update History Page

**Files:**
- Modify: `src/app/history/page.tsx`

- [ ] **Step 1: Rewrite history page**

Modify `src/app/history/page.tsx`:
- Replace `SessionRecord` display with `AudioSession` display
- Show: title, mode badge (예습/복습), language, duration, date
- "다시 듣기" button → `/player?id={sessionId}`
- Delete button → remove from localStorage + IndexedDB via `deleteAudioSession` + `deleteAudioBlobs`

- [ ] **Step 2: Verify build**

Run: `cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit 2>&1 | head -20`

- [ ] **Step 3: Commit**

```bash
git add src/app/history/page.tsx
git commit -m "feat: update history page for audio sessions"
```

---

## Task 10: Cleanup Old Code and Dependencies

**Files:**
- Delete: old pages, hooks, components, API routes, prompts
- Modify: `package.json`
- Modify: `src/app/api/extract-and-summarize/route.ts`

- [ ] **Step 1: Delete old files**

Delete these files/directories:
```
src/app/session/
src/app/vocab/
src/app/reading/
src/app/api/signed-url/
src/app/api/evaluate/
src/app/api/vocab-parse/
src/app/api/extract/
src/app/api/summarize/
src/hooks/useVoiceSession.ts
src/hooks/useContentExtraction.ts
src/lib/prompts.ts
src/components/session/
src/components/vocab/
src/components/layout/ModeSelector.tsx
src/types/session.ts
server.mjs
```

- [ ] **Step 2: Clean up extract-and-summarize API**

Modify `src/app/api/extract-and-summarize/route.ts`:
- Remove `agentSystemPrompt` from response
- Remove import of `getAgentInstructions` from prompts.ts
- Keep OCR + summarization logic as-is

- [ ] **Step 3: Remove unused packages**

Run:
```bash
npm uninstall @elevenlabs/react @elevenlabs/client @anthropic-ai/sdk
```

- [ ] **Step 4: Remove unused types from content.ts**

Update `src/types/content.ts` — remove `VocabParseResult` if present. Keep `ExtractedContent` and `SummaryResult`.

- [ ] **Step 5: Full build verification**

Run:
```bash
cd /Users/jueunlee/projects/reciting2 && npx tsc --noEmit
npm run build
```

Expected: Clean compile with no errors.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: remove old voice agent code, unused deps and pages"
```

---

## Task 11: Update CLAUDE.md and STATUS.md

**Files:**
- Modify: `CLAUDE.md` (project root)
- Modify: `STATUS.md`

- [ ] **Step 1: Update CLAUDE.md**

Update the project-level `CLAUDE.md` to reflect the new architecture:
- Change overview to Mini NotebookLM description
- Update data flow diagram
- Update key files list
- Remove ElevenLabs agent references
- Update environment variables (remove ELEVENLABS_AGENT_ID)

- [ ] **Step 2: Update STATUS.md**

Update STATUS.md with current state: completed pivot, new flow, any remaining issues.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md STATUS.md
git commit -m "docs: update project docs for Mini NotebookLM pivot"
```

---

## Task 12: Smoke Test

- [ ] **Step 1: Start dev server**

Run: `cd /Users/jueunlee/projects/reciting2 && npm run dev`

- [ ] **Step 2: Test the full flow**

1. Open `http://localhost:3000`
2. Click "학습 자료 입력하기"
3. Upload a test image or PDF (1 page of study material)
4. Verify extraction and key points display
5. Select 예습/복습, 한국어, 빠르게
6. Click "대화 만들기"
7. Wait for generation (observe progress indicator)
8. Verify audio plays with subtitles
9. Test play/pause, speed change, script scroll
10. Go back → check history → replay

- [ ] **Step 3: Fix any issues found during smoke test**

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "fix: address smoke test issues"
```
