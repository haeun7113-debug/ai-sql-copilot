export interface AiChatResponse {
  mode: "mock" | "qwen" | "dictionary";
  question: string;
  stages: string[];
  sql_example: string;
  executed: boolean;
  rows: { branch: string; sales: number }[];
  summary: string;
}
