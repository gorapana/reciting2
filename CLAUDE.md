# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Reciting2 is a mobile-first "Mini NotebookLM" — an educational web app that transforms study materials into podcast-style audio conversations. Students capture study materials via camera/file upload/PDF, AI extracts and summarizes the content, generates a two-host podcast script, then converts it to audio using ElevenLabs TTS. The result is a NotebookLM-like audio experience optimized for memorization.

## Commands

```bash
npm run dev          # Start dev server (Turbopack)
npm run build        # Production build
npm run lint         # ESLint
npx tsc --noEmit     # Type check
```

## Architecture

**"Capture → Summarize → Script → Audio → Play"** — The backend pipeline extracts text from study materials, generates a podcast-style conversation script between two hosts, then synthesizes each turn into audio segments via ElevenLabs TTS REST API. The client stitches segments together for seamless playback.

### Data Flow
```
Camera/Upload/PDF → /api/extract-and-summarize (Gemini 2.5 Flash OCR + summarization)
                  → /api/generate-script (two-host podcast script generation)
                  → /api/generate-audio (ElevenLabs TTS REST API, per-turn audio)
                  → IndexedDB (audio blobs stored client-side)
                  → Player page (sequential segment playback with transcript sync)
```

### Two Learning Modes
- **Preview** (`preview`): First-pass overview of study material as an engaging podcast conversation
- **Review** (`review`): Deeper review emphasizing key points that must be memorized

### Key Integration Points
- **ElevenLabs TTS REST API**: Used server-side only for text-to-speech generation. Two voice IDs for host1/host2. No Conversational AI Agent — purely batch TTS.
- **OpenRouter API (Gemini 2.5 Flash)**: Used server-side for OCR (Vision), summarization, and podcast script generation. Client: `src/lib/anthropic.ts` (OpenAI SDK pointing to OpenRouter).
- **Storage**: IndexedDB for audio blobs (`src/lib/audio-storage.ts`), localStorage for session metadata and content (`src/lib/storage.ts`).

### Critical Files
- `src/hooks/useAudioPlayer.ts` - Core hook for sequential audio segment playback with transcript sync
- `src/hooks/useAudioGeneration.ts` - Hook managing script generation → audio generation pipeline
- `src/lib/script-prompts.ts` - Podcast script generation prompts for preview/review modes
- `src/lib/audio-storage.ts` - IndexedDB wrapper for storing/retrieving audio blobs
- `src/lib/storage.ts` - localStorage utilities for session metadata
- `src/app/api/extract-and-summarize/route.ts` - Vision OCR + key point extraction
- `src/app/api/extract-pdf/route.ts` - PDF text extraction (pdf-parse)
- `src/app/api/generate-script/route.ts` - Two-host podcast script generation
- `src/app/api/generate-audio/route.ts` - ElevenLabs TTS audio generation (per-turn)
- `src/app/player/page.tsx` - Audio player with transcript display
- `src/types/audio-session.ts` - Core types: ConversationTurn, AudioSession, etc.

### Environment Variables (.env.local)
```
OPENROUTER_API_KEY=sk-or-...
ELEVENLABS_API_KEY=xi_...
```

## Tech Stack
- Next.js 16 (App Router) + TypeScript + Tailwind CSS v4
- `openai` SDK via OpenRouter (`google/gemini-2.5-flash`) for LLM (server-side)
- ElevenLabs TTS REST API for audio generation (server-side)
- `pdf-parse` for PDF text extraction
- IndexedDB for audio blob storage, localStorage for metadata
