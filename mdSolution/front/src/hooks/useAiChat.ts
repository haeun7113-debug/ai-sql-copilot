import { useState } from "react";
import { askAi } from "../apis/aiChatApi";
import type { AiChatResponse } from "../types/aiChat";
export function useAiChat() {
  const [result, setResult] = useState<AiChatResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(question: string) {
    setBusy(true); setError(""); setResult(null);
    try { setResult(await askAi(question)); }
    catch { setError("API 요청에 실패했습니다. 백엔드 실행 상태를 확인하세요."); }
    finally { setBusy(false); }
  }
  return { result, busy, error, send };
}
