import api from "./axiosInstance";

export type CopilotTask = "chat" | "word" | "term" | "forbidden" | "schema" | "erd" | "sql" | "analysis" | "report";
export type ConversationTurn = { question: string; answer: string };
export type CopilotResult = { mode: "qwen" | "dictionary" | "guide"; model: string; task: CopilotTask; answer: string; sql: string; executed: false; handoff?: CopilotTask | null };

export async function askCopilot(task: CopilotTask, question: string, context = "", signal?: AbortSignal, history: ConversationTurn[] = []) {
  const response = await api.post<CopilotResult>("/ai/chat/assist", { task, question, context, history: history.slice(-4).map(turn => ({ question: turn.question, answer: turn.answer.slice(0, 3000) })) }, { timeout: 50000, signal });
  return response.data;
}
