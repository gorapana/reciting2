import { NextRequest, NextResponse } from 'next/server';
import { ConversationTurn, AudioSegmentMeta } from '@/types/audio-session';

// Voice IDs — placeholders, replace with actual Korean/English voice pairs from ElevenLabs library
const VOICE_MAP = {
  ko: {
    host1: 'ksaI0TCD9BstzEzlxj4q',  // Seulki
    host2: '4JJwo477JUAx3HV0T7n7',  // Korean host2
  },
  en: {
    host1: '8iDUAV5slUpRv30f3cyz',  // English host1
    host2: 'Hh0rE70WfnSFN80K8uJC',  // English host2
  },
};

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY!;
const MODEL_ID = 'eleven_multilingual_v2';
const CONCURRENCY = 3;

export const maxDuration = 120;

async function generateTurnAudio(
  text: string,
  voiceId: string,
): Promise<ArrayBuffer> {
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

  return response.arrayBuffer();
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
      batch.map(async (turn) => {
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
        blobs.push(Buffer.from(result.value));
        segments.push({
          index: globalIdx,
          speaker: turns[globalIdx].speaker,
          duration: 0, // Duration computed client-side via AudioContext.decodeAudioData
        });
      } else {
        // Push empty placeholder for failed turn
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

    const totalDuration = segments.reduce((sum, s) => sum + s.duration, 0);

    // Encode each blob as base64 for JSON transport
    // Client will convert to Blob and store in IndexedDB
    const audioData = blobs.map(b => b.toString('base64'));

    return NextResponse.json({
      audioSegments: segments,
      audioData,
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
