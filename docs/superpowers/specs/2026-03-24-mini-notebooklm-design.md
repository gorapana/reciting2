# Mini NotebookLM - Design Spec

## Overview

Reciting2를 "미니 NotebookLM"으로 피봇. 학습 자료(1-2장)를 입력하면 두 사람이 대화하는 팟캐스트 형태의 오디오를 생성하여 예습/복습에 활용한다.

## Core Value

> 수업 전에 교재 찍어서 예습 오디오 듣고, 수업 후에 다시 들으면서 복습

## User Flow

```
홈 → 자료 입력(촬영/파일/PDF) → 내용 확인 + 설정 → 생성 대기 → 오디오 플레이어
```

## Decisions

| 결정 | 선택 |
|------|------|
| 대화 형태 | 두 사람 대화 (NotebookLM 스타일) |
| 언어 | 기본 한국어, 영어 선택 가능 |
| 길이 | 사용자 선택: 빠르게(3-5분) / 자세하게(5-8분) |
| 음성 | ElevenLabs 기본 음성 라이브러리 2개 |
| 인터랙션 | 순수 청취 (퀴즈는 v2에서) |
| 생성 방식 | 단일 LLM 호출로 전체 스크립트 → TTS 일괄 생성 |
| 모드 | 예습 / 복습 구분 (같은 자료, 다른 대화) |

## Page Structure

```
/                → 홈: "학습 자료 입력하기" 버튼
/capture         → 카메라/파일/PDF 입력 (기존 재활용)
/review          → 추출 내용 확인 + 설정 (예습·복습, 언어, 길이)
/player          → 오디오 플레이어 (신규)
/history         → 이전 오디오 목록 + 다시 듣기 (기존 개편)
```

삭제: `/session`, `/vocab`, `/reading`, `/quiz`

## API Structure

### 기존 유지 (수정)
- `POST /api/extract-and-summarize` — OCR + 요약. `agentSystemPrompt` 필드 제거, `mode` 파라미터를 선택적으로 변경 (더 이상 모드별 프롬프트 불필요)
- `POST /api/extract-pdf` — PDF 텍스트 추출 (capture 페이지에서 사용)

### 신규
- `POST /api/generate-script` — 대화 스크립트 생성 (JSON mode 강제, 실패 시 1회 재시도)
- `POST /api/generate-audio` — ElevenLabs TTS 오디오 생성 (3개씩 병렬 호출, 실패 턴 1회 재시도)

### 삭제
- `/api/signed-url`, `/api/evaluate`, `/api/vocab-parse`, `/api/extract`, `/api/summarize`

## Data Flow

```
[입력] 이미지/PDF/텍스트 (1-2장)
   ↓
[/api/extract-and-summarize] Gemini 2.5 Flash via OpenRouter
   → { text, keyPoints, summary, language }
   ↓
[/api/generate-script] Gemini 2.5 Flash via OpenRouter
   Request: { text, keyPoints, mode: 'preview'|'review', language, length }
   → 대화 스크립트 JSON 반환
   ↓
[/api/generate-audio] ElevenLabs TTS REST API
   Request: { script: ConversationTurn[] , language }
   → host1 = voice_id_A, host2 = voice_id_B
   → 각 턴 오디오 Base64 반환
   ↓
[/player] 순서대로 재생 + 자막 표시
```

## Key Types

```typescript
interface ConversationTurn {
  speaker: 'host1' | 'host2';
  text: string;
  isKeyPoint?: boolean;     // 핵심 포인트 → 플레이어에서 시각적 강조
  mustMemorize?: boolean;   // 암기 필수 → 별도 하이라이트
  duration?: number;        // TTS 생성 후 채워짐 (초)
  startTime?: number;       // 누적 시작 시간 (초) — 자막 싱크용
}

interface GenerateScriptRequest {
  text: string;
  keyPoints: string[];      // extract-and-summarize의 KeyPoint[].point를 문자열 배열로 변환
  mode: 'preview' | 'review';
  language: 'ko' | 'en';
  length: 'short' | 'detailed';  // short: 10-15턴, detailed: 20-30턴
}

interface GenerateScriptResponse {
  title: string;
  turns: ConversationTurn[];
}

interface GenerateAudioRequest {
  turns: ConversationTurn[];
  language: 'ko' | 'en';
}

interface GenerateAudioResponse {
  audioSegments: {
    index: number;
    speaker: 'host1' | 'host2';
    duration: number; // seconds
  }[];
  totalDuration: number;
  // 오디오 바이너리는 IndexedDB에 직접 저장 (base64 JSON 전송 대신)
}

// localStorage에 저장 (메타데이터만, 오디오 제외)
interface AudioSession {
  id: string;
  title: string;
  sourceText: string;
  keyPoints: string[];
  mode: 'preview' | 'review';
  language: 'ko' | 'en';
  length: 'short' | 'detailed';
  script: ConversationTurn[];  // duration, startTime 포함
  totalDuration: number;
  createdAt: string;
  // 오디오는 IndexedDB 'audio-store'에 sessionId 키로 저장
}
```

## Audio Storage Strategy

localStorage의 5-10MB 제한으로 인해 오디오와 메타데이터를 분리 저장:

- **메타데이터** (localStorage): `AudioSession` — 스크립트, 설정, 제목 등 (~50KB)
- **오디오** (IndexedDB): `audio-store` DB에 `{sessionId}-{turnIndex}` 키로 Blob 저장

`src/lib/audio-storage.ts` 유틸리티:
- `saveAudioBlobs(sessionId, blobs[])` — IndexedDB에 저장
- `getAudioBlobs(sessionId)` — 전체 턴 오디오 로드
- `deleteAudioBlobs(sessionId)` — 세션 삭제 시 정리
- 최대 10개 세션 보관, 초과 시 가장 오래된 세션 자동 삭제

## Preview vs Review Mode

| | 예습 (preview) | 복습 (review) |
|---|---|---|
| 톤 | "오늘 이런 거 배울 건데, 진짜 재밌어" | "오늘 배운 거 정리해볼까?" |
| 초점 | 개념 소개, 왜 중요한지, 수업에서 주목할 포인트 | 핵심 요약, 헷갈리는 부분, 기억 팁 |
| 깊이 | 넓고 가볍게 | 좁고 단단하게 |
| 마무리 | "수업 들을 때 이 부분 잘 들어봐!" | "이것만 기억하면 돼!" |

## Key Point Emphasis Strategy

스크립트 생성 프롬프트에 다음 5가지 강조 기법을 반영:

1. **반복 확인** — Host1 설명 → Host2 "잠깐, 그러면 X라는 거지?" 로 재확인
2. **명시적 시그널** — "이건 꼭 기억해야 해", "시험에 나올 만한 부분인데"
3. **대비/오개념** — "보통 X라고 착각하는데, 실제로는 Y야"
4. **기억법 제시** — 두 호스트가 암기 팁/연상법을 만들어냄
5. **마무리 요약** — 대화 끝에 "핵심 3가지만 다시 정리하면..."

플레이어 UI에서 `isKeyPoint` 턴은 자막 색상 변경, `mustMemorize` 턴은 아이콘+강조로 시각 구분.

## Audio Player UX

```
┌─────────────────────────────────┐
│  광합성의 원리        [예습] 🔖  │  ← 제목 + 모드 뱃지
├─────────────────────────────────┤
│                                 │
│  🎙️ 호스트1                     │
│  "오늘 진짜 재밌는 주제를       │  ← 현재 자막 (큰 글씨)
│   가져왔어요!"                  │
│                                 │
│  ⭐ 핵심 포인트                  │  ← isKeyPoint일 때 표시
│                                 │
├─────────────────────────────────┤
│   advancement bar                │
│  ▶️   advancement  1:23 / 4:30    │
│         0.75x  1x  1.25x  1.5x │  ← 배속
├─────────────────────────────────┤
│  📜 전체 스크립트               │  ← 스크롤 뷰
│  호스트1: 오늘 진짜 재밌는...  │     현재 턴 하이라이트
│  호스트2: 오 뭔데요?           │
│  호스트1: 광합성이라고...  ⭐   │
│  ...                           │
└─────────────────────────────────┘
```

## What Gets Removed

- `useVoiceSession.ts` — ElevenLabs 실시간 음성 에이전트 훅
- `@elevenlabs/react`, `@elevenlabs/client` 패키지 — TTS REST API만 사용
- `/api/signed-url` — agent WebSocket 인증 불필요
- `/api/evaluate`, `/api/vocab-parse` — 모드 통합으로 불필요
- `/api/extract`, `/api/summarize` — extract-and-summarize로 통합 완료
- `src/app/session/`, `src/app/vocab/`, `src/app/reading/` — 삭제
- `src/lib/prompts.ts` 모드별 프롬프트 — 스크립트 생성 프롬프트로 교체
- ElevenLabs agent 대시보드 설정 — 불필요
- `clientTools` (mark_point_covered, end_session_with_results) — 삭제
- HTTPS 커스텀 서버 (`server.mjs`) — 마이크 불필요로 일반 HTTP 가능

## What Gets Added

- `src/app/player/page.tsx` — 오디오 플레이어 페이지
- `src/hooks/useAudioPlayer.ts` — 오디오 재생 훅
- `src/app/api/generate-script/route.ts` — 대화 스크립트 생성 API
- `src/app/api/generate-audio/route.ts` — TTS 오디오 생성 API
- `src/lib/script-prompts.ts` — 스크립트 생성 프롬프트 (예습/복습)
- `src/components/player/` — 플레이어 UI 컴포넌트들

## Environment Variables

```
OPENROUTER_API_KEY=sk-or-...     # 유지 (스크립트 생성)
ELEVENLABS_API_KEY=xi_...        # 유지 (TTS API)
# ELEVENLABS_AGENT_ID 삭제
```

## Tech Stack Changes

| | Before | After |
|---|---|---|
| ElevenLabs | Conversational AI Agent (WebSocket) | TTS REST API only |
| LLM usage | OCR + 요약 + 에이전트 프롬프트 | OCR + 요약 + 스크립트 생성 |
| 마이크 | 필수 (음성 대화) | 불필요 |
| HTTPS | 필수 (마이크 접근) | 불필요 (배포 시만) |
| 학습 모드 | 3개 (recite, vocab, reading) | 2개 (preview, review) |

## TTS Generation Strategy

- ElevenLabs TTS REST API (`/v1/text-to-speech/{voice_id}`)
- **병렬도**: 3개씩 동시 호출 (ElevenLabs rate limit 고려)
- **에러 처리**: 실패한 턴은 1회 재시도, 2회 실패 시 해당 턴 스킵하고 나머지 계속
- **예상 시간**: short(15턴) ~15-20초, detailed(30턴) ~30-45초
- **진행률**: 클라이언트에 생성 진행률 전달 ("15개 중 8개 생성 완료...")
- **음성 선택**: 한국어 2개, 영어 2개 — 구체적 voice_id는 구현 시 ElevenLabs 라이브러리에서 선택

## Generation UX

`/review` 페이지에서 "대화 만들기" 버튼 클릭 → 같은 페이지 내 생성 로딩 상태:

```
┌─────────────────────────────────┐
│                                 │
│   🎙️ 대화를 만들고 있어요...    │
│                                 │
│   ████████░░░░░░  8 / 15       │  ← 턴 생성 진행률
│                                 │
│   "스크립트 생성 완료"  ✓       │
│   "오디오 생성 중..."           │
│                                 │
└─────────────────────────────────┘
```

완료되면 자동으로 `/player?id={sessionId}`로 이동.

## Capture Page Changes

기존 capture 페이지의 모드 선택(recite/vocab/reading) 제거. 촬영/업로드 후 바로 `/review`로 이동. 라우팅: `/capture` → `/review` (단일 경로).

## Dependency Cleanup

제거할 패키지:
- `@elevenlabs/react`, `@elevenlabs/client` — TTS REST API만 사용
- `@anthropic-ai/sdk` — 미사용

## Out of Scope (v2)

- 퀴즈 기능 (청취 후 이해도 확인)
- 구간 반복 재생
- 오디오 다운로드/오프라인 재생
- 사용자 인증/클라우드 저장
- 스크립트 편집 기능
