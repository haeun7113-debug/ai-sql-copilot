import { useState } from "react";
import { askAi } from "../apis/aiChatApi";
import type { AiChatResponse } from "../types/aiChat";
import { getDictErrorMessage } from "../utils/getDictErrorMessage";
export function useAiChat() {
  const [result, setResult] = useState<AiChatResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(question: string) {
    setBusy(true); setError(""); setResult(null);
    try { setResult(await askAi(question)); }
    catch (cause) { setError(getDictErrorMessage(cause)); }
    finally { setBusy(false); }
  }
  return { result, busy, error, send };
}
