export interface AIInsight {
  _id: string;
  month: string;
  response: string;
  inputTokens: number;
  outputTokens: number;
  generatedAt: string;
}

export interface InsightHistoryItem {
  _id: string;
  month: string;
  generatedAt: string;
  inputTokens: number;
  outputTokens: number;
}
