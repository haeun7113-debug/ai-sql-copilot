import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../../apis/axiosInstance";
import { getDictErrorMessage } from "../../utils/getDictErrorMessage";

export default function AiModelManager() {
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  async function check() {
    setBusy(true); setError(""); setAvailable(null);
    try {
      const response = await api.get<{ available: boolean }>("/ai/chat/model", { timeout: 15000 });
      setAvailable(response.data.available);
    } catch (cause) { setError(getDictErrorMessage(cause)); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
    <h1 className="text-2xl font-bold">AI 모델 연결 상태</h1>
    <p>연결 모델: <code>shared-qwen4</code></p>
    <p className="text-sm text-slate-600">서버의 모델 목록에 등록되어 있는지 확인합니다. 실제 응답 생성 여부는 AI 채팅에서 확인하세요. 모델 교체와 학습 버전 관리는 아직 제공하지 않습니다.</p>
    <button type="button" onClick={() => void check()} disabled={busy} className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">{busy ? "확인 중…" : "연결 상태 확인"}</button>
    {available !== null && <p role="status">{available ? "Qwen 모델이 목록에 등록되어 있습니다." : "서버에 연결됐지만 shared-qwen4 모델이 목록에 없습니다."}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <p><Link to="/ai/chat" className="text-indigo-600">AI 채팅으로 이동</Link></p>
  </section>;
}
