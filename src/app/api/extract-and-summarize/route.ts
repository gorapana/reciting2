import { NextRequest, NextResponse } from "next/server";
import openrouter, { MODEL } from "@/lib/anthropic";

export const dynamic = "force-dynamic";

const COMBINED_PROMPT = `You are a study content analyzer. Do two tasks in one response:

1. EXTRACT: Read the main body text from the provided image(s). Preserve the original language. REMOVE any text inside parentheses () or square brackets [] that are stage directions, annotations, or notes — not part of the main content.
2. SUMMARIZE: Create 5-10 key points the student should memorize.

Respond ONLY in this JSON format (no other text):
{
  "text": "full extracted text here",
  "language": "ko or en or mixed",
  "summary": "2-3 sentence overview",
  "keyPoints": [
    { "id": "kp1", "point": "key concept", "detail": "supporting detail" },
    ...
  ]
}

Use the same language as the source material.`;

const COMBINED_TEXT_PROMPT = `You are a study content analyzer. Create a structured summary for recitation practice.

Study material:
{text}

Respond ONLY in this JSON format (no other text):
{
  "summary": "2-3 sentence overview",
  "keyPoints": [
    { "id": "kp1", "point": "key concept", "detail": "supporting detail" },
    ...
  ]
}

Create 5-10 key points. Use the same language as the study material.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { images, text: inputText, language } = body as {
      images?: string[];
      text?: string;
      language?: string;
    };

    let raw: string;

    if (images && images.length > 0) {
      // Image path: OCR + summarize in one call
      const imageContent = images.map((base64: string) => ({
        type: "image_url" as const,
        image_url: { url: `data:image/jpeg;base64,${base64}` },
      }));

      const response = await openrouter.chat.completions.create({
        model: MODEL,
        max_tokens: 4096,
        messages: [
          {
            role: "user",
            content: [
              ...imageContent,
              { type: "text", text: COMBINED_PROMPT },
            ],
          },
        ],
      });

      raw = response.choices[0]?.message?.content || "";
    } else if (inputText) {
      // Text path (from PDF): summarize only
      const prompt = COMBINED_TEXT_PROMPT.replace("{text}", inputText);

      const response = await openrouter.chat.completions.create({
        model: MODEL,
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      });

      raw = response.choices[0]?.message?.content || "";
    } else {
      return NextResponse.json(
        { error: "No images or text provided" },
        { status: 400 }
      );
    }

    // Parse JSON from response
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: "Failed to parse response" },
        { status: 500 }
      );
    }

    const parsed = JSON.parse(jsonMatch[0]);
    const detectedLang = parsed.language || language || "ko";

    return NextResponse.json({
      text: parsed.text || inputText || "",
      language: detectedLang,
      summary: parsed.summary,
      keyPoints: (parsed.keyPoints || []).map(
        (kp: { id: string; point: string; detail: string }) => ({
          ...kp,
          covered: false,
        })
      ),
    });
  } catch (error) {
    console.error("Extract-and-summarize error:", error);
    return NextResponse.json(
      { error: "분석에 실패했습니다" },
      { status: 500 }
    );
  }
}
