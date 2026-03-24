import { NextRequest, NextResponse } from 'next/server';
import openrouter from '@/lib/anthropic';
import { buildScriptPrompt } from '@/lib/script-prompts';
import { GenerateScriptRequest, GenerateScriptResponse } from '@/types/audio-session';

export const dynamic = 'force-dynamic';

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
