# Project Status

> Last updated: 2026-03-24 11:40 by Claude Code

## 완료된 작업
- Next.js 14+ 프로젝트 초기화 (App Router, TypeScript, Tailwind CSS v4)
- 3가지 학습 모드 UI 구현: 요점 말하기(recite), 단어장(vocab), 생각하며 읽기(reading)
- 카메라 촬영 / 파일 업로드 / PDF 업로드 입력 페이지 (`src/app/capture/page.tsx`)
- OpenRouter API (Gemini 2.5 Flash) 연동 — OCR + 요약 통합 API (`src/app/api/extract-and-summarize/route.ts`)
- PDF 텍스트 추출 API (`src/app/api/extract-pdf/route.ts`, pdf-parse 사용)
- ElevenLabs Conversational AI Agent 연동 (signed URL, dynamic variables, client tools)
- ElevenLabs 에이전트 "Jenny" 시스템 프롬프트 설정 (Think Aloud 3단계 포함)
- ElevenLabs client tools 등록: `mark_point_covered`, `end_session_with_results`
- Dynamic variables 5개 등록: `learning_mode`, `language`, `study_material`, `key_points`, `student_instructions`
- HTTPS 커스텀 서버 (`server.mjs`) — 모바일 마이크 접근을 위한 자체서명 인증서
- 괄호/주석 텍스트 필터링 추가 (OCR 프롬프트)

## 현재 상태
- 앱 기본 플로우 동작: 촬영 → 분석(6초) → 세션 진입 → 에이전트 대화
- HTTPS 서버: `node server.mjs` → `https://localhost:3000`, `https://192.168.45.160:3000`

### 핵심 미해결 문제
1. **음성 문제**: Seulki 음성이 정상 출력되지 않음 — 대시보드에서 직접 설정 후 Publish 필요. TTS 설정은 API로 조정함 (stability: 0.7, similarity_boost: 0.75, optimize_streaming_latency: 1). 현재 voice_id: `ksaI0TCD9BstzEzlxj4q`, model: `eleven_v3_conversational`
2. **Think Aloud 영어 읽기**: Seulki가 세션을 주도하되, 영어 문장만 Matt(English) 음성으로 읽어주길 원함. ElevenLabs는 mid-session voice switch를 지원하지 않아 **별도 TTS API로 Matt 음성 오디오를 생성하여 UI에서 재생**하는 구조 설계 필요
3. **Think Aloud 유도 부족**: 에이전트가 학습자를 제대로 가이드하지 못함 — 프롬프트 개선 또는 conversation flow 재설계 필요

## 생성된 핵심 파일
```
src/app/page.tsx                          # 홈 (3개 모드 선택)
src/app/capture/page.tsx                  # 카메라/파일/PDF 입력
src/app/review/page.tsx                   # 내용 확인 + 키포인트 편집
src/app/session/page.tsx                  # 요점 말하기 세션
src/app/vocab/page.tsx                    # 단어장 입력
src/app/vocab/session/page.tsx            # 단어 퀴즈 세션
src/app/reading/session/page.tsx          # Think Aloud 세션
src/app/history/page.tsx                  # 학습 이력
src/app/api/extract-and-summarize/route.ts # OCR + 요약 통합 API
src/app/api/extract-pdf/route.ts          # PDF 텍스트 추출
src/app/api/signed-url/route.ts           # ElevenLabs 서명 URL
src/app/api/evaluate/route.ts             # 세션 평가
src/hooks/useVoiceSession.ts              # ElevenLabs 대화 훅
src/lib/prompts.ts                        # 시스템 프롬프트 (3개 모드별)
src/lib/anthropic.ts                      # OpenRouter 클라이언트 (Gemini 2.5 Flash)
server.mjs                                # HTTPS 커스텀 서버
docs/elevenlabs-agent-system-prompt.md    # 에이전트 프롬프트 문서
```

## 다음 단계
1. **Think Aloud 영어 읽기 구조 변경** — Seulki 에이전트가 주도하면서, 영어 문장 읽기만 ElevenLabs TTS API (Matt 음성)로 별도 생성하여 UI에서 재생 → `src/hooks/useVoiceSession.ts`, `src/app/reading/session/page.tsx` 수정
2. **Think Aloud 대화 흐름 개선** — 에이전트가 학습자를 제대로 유도하도록 프롬프트 재설계 → `src/lib/prompts.ts`, ElevenLabs 대시보드 프롬프트
3. **음성 확정** — 대시보드에서 Seulki 음성 설정 확인 후 Publish, 정상 출력 검증
4. **커스텀 서버 → Next.js experimental-https 전환** — HMR 지원을 위해 `server.mjs` 대신 `npx next dev --experimental-https` 사용 시도 (sudo 권한 필요)
5. **UI 개선** — 세션 중 로딩 상태, 에러 핸들링, 모바일 터치 최적화

## 블로커 / 이슈
- **ElevenLabs mid-session voice switch 불가** — 한 세션에서 Seulki↔Matt 전환 안 됨. 별도 TTS API + UI 재생 구조 필요
- **HTTPS 자체서명 인증서** — 모바일에서 "안전하지 않음" 경고 표시. 실 배포 시 Vercel로 해결
- **커스텀 서버(server.mjs) HMR 미지원** — 코드 변경마다 서버 재시작 필요
- **ElevenLabs voice API 401** — API 키로 음성 상세 정보 조회 불가 (공유 음성), 대시보드에서만 확인 가능

## 핵심 결정사항
- **LLM**: OpenRouter + `google/gemini-2.5-flash` (Kimi K2.5에서 변경 — 17배 빠름, 6초 처리)
- **음성**: Seulki로 모든 세션 통일 (mid-session voice switch 불가로 인한 결정)
- **TTS 모델**: `eleven_v3_conversational` (사용자가 대시보드에서 변경)
- **아키텍처**: "Backend Prepares, Agent Executes" — 서버에서 내용 분석 후 동적 변수로 에이전트에 주입
- **인증 없음**: MVP는 localStorage 기반
- **PDF 입력**: pdf-parse로 서버사이드 즉시 추출 (LLM 호출 불필요)

## 환경 변수 (.env.local)
```
OPENROUTER_API_KEY=sk-or-v1-...
ELEVENLABS_API_KEY=37e41a...
ELEVENLABS_AGENT_ID=agent_3601kmdjd693fn7vq8759bj8x994
```

## ElevenLabs Agent 설정
- Agent ID: `agent_3601kmdjd693fn7vq8759bj8x994`
- Agent Name: Jenny
- Tool IDs: `tool_7701kmdmgg3aejn960xea1krsex6` (mark_point_covered), `tool_6501kmdmggb0f3hvwrr52mztp76d` (end_session_with_results)
- Matt voice_id: `pwMBn0SsmN1220Aorv15`
