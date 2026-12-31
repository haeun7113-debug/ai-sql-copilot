import { Link } from "react-router-dom";
import type { CopilotResult } from "../apis/copilotApi";
import { copilotTasks } from "../utils/copilotTasks";
import SqlViewer from "./sql/SqlViewer";

export default function CopilotReply({ result, question }: { result: CopilotResult; question: string }) {
  const target = result.handoff && copilotTasks[result.handoff];
  return <div className="space-y-3">
    <p className="text-xs font-medium text-indigo-700">{result.mode === "dictionary" ? "등록 사전 검색 결과" : result.mode === "guide" ? "알맞은 업무로 안내할게요" : "AI 답변 · 사용 전 확인해주세요"}</p>
    <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-800">{result.answer}</p>
    {target && <Link to={target.path} state={{ copilotDraft: { task: result.handoff, question } }} className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">{target.label}{result.handoff === "forbidden" ? "으로 이동" : "에서 이어서 질문"} →</Link>}
    {result.sql && <><p className="text-sm font-semibold">SQL 초안 · 미실행 · 검증 전</p><SqlViewer sql={result.sql} /></>}
  </div>;
}
