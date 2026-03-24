# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Reciting2 is a mobile-first educational web app that helps learners memorize study materials by speaking key points aloud. Students capture study materials via camera/file upload, AI extracts and summarizes the content, then an ElevenLabs voice agent conducts interactive conversations to guide recitation practice.

## Commands

```bash
npm run dev          # Start dev server (Turbopack)
npm run build        # Production build
npm run lint         # ESLint
npx tsc --noEmit     # Type check
```

## Architecture

**"Backend Prepares, Agent Executes"** - Our backend (OpenRouter API / Kimi K2.5) analyzes content and generates instructions, then ElevenLabs Conversational AI Agent executes the voice conversation using those instructions as dynamic variables.

### Data Flow
```
Camera/Upload → /api/extract (Kimi K2.5 Vision OCR via OpenRouter)
             → /api/summarize (key points + agent prompt)
             → /api/signed-url (ElevenLabs auth)
             → ElevenLabs Agent voice session (dynamicVariables inject study content)
             → clientTools update UI in real-time
```

### Three Learning Modes
- **요점 말하기** (`recite`): Recite key points from study material
- **단어장** (`vocab`): Vocabulary pronunciation + quiz
- **생각하며 읽기** (`reading`): Thinking Aloud reading comprehension

### Key Integration Points
- **ElevenLabs**: Single agent configured in dashboard with `{{dynamic_variables}}` placeholders. One agent handles all 3 modes via `{{learning_mode}}` and `{{student_instructions}}`.
- **OpenRouter API (Kimi K2.5)**: Used server-side only for OCR (Vision), summarization, vocab parsing, and evaluation. Client: `src/lib/anthropic.ts` (OpenAI SDK pointing to OpenRouter).
- **Storage**: localStorage for MVP (no auth, no database).

### Critical Files
- `src/hooks/useVoiceSession.ts` - Core hook bridging ElevenLabs `useConversation` with app state
- `src/lib/prompts.ts` - All system prompts and agent instruction generators for each mode
- `src/app/api/signed-url/route.ts` - Server-side ElevenLabs signed URL (keeps API key secure)
- `src/app/api/extract/route.ts` - Vision OCR entry point

### Environment Variables (.env.local)
```
OPENROUTER_API_KEY=sk-or-...
ELEVENLABS_API_KEY=xi_...
ELEVENLABS_AGENT_ID=...
```

### ElevenLabs Agent Dashboard Setup
The agent's system prompt must include these dynamic variable placeholders:
- `{{study_material}}`, `{{key_points}}`, `{{learning_mode}}`, `{{language}}`, `{{student_instructions}}`

Client tools to register: `mark_point_covered({ pointId })`, `end_session_with_results({ score, feedback })`

## Tech Stack
- Next.js 14+ (App Router) + TypeScript + Tailwind CSS v4
- `@elevenlabs/react` + `@elevenlabs/client` for voice conversations
- `openai` SDK via OpenRouter (`moonshotai/kimi-k2.5`) for LLM (server-side)
- No database - localStorage for MVP
