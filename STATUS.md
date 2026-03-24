# Project Status

> Last updated: 2026-03-24 by Claude Code

## 완료된 작업

### Mini NotebookLM 피봇 (전체 완료)
- **Task 1**: 타입 정의 + IndexedDB 오디오 저장소 (`src/types/audio-session.ts`, `src/lib/audio-storage.ts`)
- **Task 2**: 팟캐스트 스크립트 생성 API (`src/app/api/generate-script/route.ts`, `src/lib/script-prompts.ts`)
- **Task 3**: ElevenLabs TTS 오디오 생성 API (`src/app/api/generate-audio/route.ts`)
- **Task 4**: 오디오 플레이어 훅 (`src/hooks/useAudioPlayer.ts`)
- **Task 5**: 플레이어 UI 컴포넌트 (`src/components/player/`)
- **Task 6**: 플레이어 페이지 (`src/app/player/page.tsx`)
- **Task 7**: 리뷰 페이지 개편 — 스크립트 생성 + 오디오 생성 플로우 (`src/app/review/page.tsx`)
- **Task 8**: 홈 + 캡처 페이지 단순화
- **Task 9**: 히스토리 페이지 업데이트 (`src/app/history/page.tsx`)
- **Task 10**: 레거시 코드 정리 — ElevenLabs Agent, voice session 코드 제거
- **Task 11**: CLAUDE.md / STATUS.md 문서 업데이트

### 이전 작업 (피봇 전)
- Next.js 프로젝트 초기화 (App Router, TypeScript, Tailwind CSS v4)
- 카메라 촬영 / 파일 업로드 / PDF 업로드 입력 페이지
- OpenRouter API (Gemini 2.5 Flash) 연동 — OCR + 요약 통합 API
- PDF 텍스트 추출 API (pdf-parse)

## 현재 상태
- 앱 기본 플로우 동작: 촬영/업로드 → 분석(OCR+요약) → 리뷰(키포인트 확인) → 스크립트 생성 → 오디오 생성 → 플레이어
- ElevenLabs Conversational AI Agent 코드 완전 제거됨
- 2가지 모드: Preview (첫 학습 개요) / Review (핵심 복습)

## 다음 단계
1. **스모크 테스트** — 전체 플로우 E2E 점검 (캡처 → 플레이어까지)
2. **음성 ID 선택** — host1/host2 ElevenLabs voice ID 최종 확정
3. **배포** — Vercel 배포 설정 + 환경변수 등록
4. **UI 개선** — 로딩 상태 개선, 에러 핸들링, 모바일 터치 최적화
5. **오디오 캐싱** — 동일 세션 재생성 방지, IndexedDB 정리 정책

## 핵심 결정사항
- **아키텍처 피봇**: ElevenLabs Conversational AI Agent (실시간 대화) → ElevenLabs TTS REST API (팟캐스트 생성)
- **LLM**: OpenRouter + `google/gemini-2.5-flash`
- **오디오 저장**: IndexedDB (audio blobs) + localStorage (세션 메타데이터)
- **인증 없음**: MVP는 localStorage 기반
- **PDF 입력**: pdf-parse로 서버사이드 즉시 추출

## 환경 변수 (.env.local)
```
OPENROUTER_API_KEY=sk-or-v1-...
ELEVENLABS_API_KEY=...
```
