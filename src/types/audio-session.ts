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
