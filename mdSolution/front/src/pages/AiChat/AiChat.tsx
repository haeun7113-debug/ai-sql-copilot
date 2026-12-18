import { useState } from "react";
import { Link } from "react-router-dom";
import { useAiChat } from "../../hooks/useAiChat";
import SqlViewer from "../../components/sql/SqlViewer";
import ValidationResult from "../../components/sql/ValidationResult";
import DataTable from "../../components/chart/DataTable";
export default function AiChat() {
  const [question, setQuestion] = useState("서울 지점별 매출을 알려줘");
  const { result, busy, error, send } = useAiChat();
  return <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
    <h1 className="text-2xl font-bold">AI SQL Copilot</h1>
    <p className="text-sm text-slate-600">개발용 Mock 화면입니다. 질문과 무관한 고정 예시 데이터이며 실제 DB나 AI에 연결하지 않습니다.</p>
    <nav className="flex flex-wrap gap-4 text-sm text-indigo-700">
      <Link to="/ai/sql">SQL 기록</Link><Link to="/ai/analysis">데이터 분석</Link><Link to="/ai/reports">보고서</Link><Link to="/ai/models">모델 관리 계획</Link>
    </nav>
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (question.trim()) void send(question.trim()); }}>
      <label htmlFor="ai-question" className="block font-medium">자연어 질문</label>
      <textarea id="ai-question" className="w-full rounded-md border border-slate-300 p-3" value={question} maxLength={2000} required onChange={(e) => setQuestion(e.target.value)} />
      <button className="rounded-md bg-indigo-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy || !question.trim()}>{busy ? "요청 중" : "Mock 분석 요청"}</button>
    </form>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {result && <div className="space-y-3">
      <h2 className="font-semibold">예정 처리 단계</h2><p>{result.stages.join(" → ")}</p>
      <h2 className="font-semibold">SQL 예시 (미실행)</h2><SqlViewer sql={result.sql_example}/><ValidationResult/>
      <h2 className="font-semibold">가상 조회 결과</h2><DataTable rows={result.rows}/><p>{result.summary}</p>
    </div>}
  </section>;
}
