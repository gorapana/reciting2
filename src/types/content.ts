export interface KeyPoint {
  id: string;
  point: string;
  detail: string;
  covered: boolean;
}

export interface ExtractedContent {
  text: string;
  language: "ko" | "en" | "mixed";
}

export interface SummaryResult {
  summary: string;
  keyPoints: KeyPoint[];
}
