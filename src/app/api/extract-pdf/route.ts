import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    // Dynamic import to avoid build-time DOMMatrix error from pdf-parse
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse");
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const data = await pdfParse(buffer);

    const text = data.text?.trim() || "";
    if (!text) {
      return NextResponse.json(
        { error: "PDF에서 텍스트를 추출할 수 없습니다" },
        { status: 400 }
      );
    }

    // Detect language
    const koCount = (text.match(/[\uac00-\ud7af]/g) || []).length;
    const enCount = (text.match(/[a-zA-Z]/g) || []).length;
    const language =
      koCount > enCount ? "ko" : enCount > koCount ? "en" : "mixed";

    return NextResponse.json({ text, language });
  } catch (error) {
    console.error("PDF extract error:", error);
    return NextResponse.json(
      { error: "PDF 처리에 실패했습니다" },
      { status: 500 }
    );
  }
}
