import api from "./axiosInstance";
import type { AiChatResponse } from "../types/aiChat";
export async function askAi(question: string): Promise<AiChatResponse> {
  const response = await api.post<AiChatResponse>("/ai/chat/query", { question }, { timeout: 50000 });
  return response.data;
}
