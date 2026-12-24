import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAiChat } from "../../hooks/useAiChat";
import { useFileUpload } from "../../hooks/useFileUpload";
import type { AttachedQuestion } from "../../types/file";
import FileUploader from "../../components/upload/FileUploader";
import { QuestionFiles } from "../../components/upload/AttachmentList";
import SqlViewer from "../../components/sql/SqlViewer";
import ValidationResult from "../../components/sql/ValidationResult";
import DataTable from "../../components/chart/DataTable";
export default function AiChat() {
  const [question, setQuestion] = useState("서울 지점별 매출을 알려줘");
  const [attachedQuestions, setAttachedQuestions] = useState<AttachedQuestion[]>([]);
  const nextId = useRef(0);
  const { result, busy, error, send } = useAiChat();
  const upload = useFileUpload();
  const hasAttachments = upload.attachments.length > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (busy || upload.busy || upload.hasFailures || !text) return;
    if (!hasAttachments) {
      void send(text);
      return;
    }
    const files = upload.takeAttachments();
    const item = { id: ++nextId.current, question: text, attachment_ids: files.map((file) => file.id), files };
    setAttachedQuestions((current) => [...current, item]);
    setQuestion("");
  }
  return <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
    <h1 className="text-2xl font-bold">AI SQL Copilot</h1>
    <p className="text-sm text-slate-600">첨부 파일의 데이터와 기초 통계를 확인할 수 있습니다. 파일 없는 질문은 기존 개발용 예시 결과를 표시합니다.</p>
    <nav className="flex flex-wrap gap-4 text-sm text-indigo-700">
      <Link to="/ai/sql">SQL 기록</Link><Link to="/ai/analysis">데이터 분석</Link><Link to="/ai/reports">보고서</Link><Link to="/ai/models">모델 관리 계획</Link>
    </nav>
    <form className="space-y-3" onSubmit={submit}>
      <label htmlFor="ai-question" className="block font-medium">자연어 질문</label>
      <textarea id="ai-question" className="w-full rounded-md border border-slate-300 p-3" value={question} maxLength={2000} required onChange={(e) => setQuestion(e.target.value)} />
      <FileUploader upload={upload} />
      <button className="rounded-md bg-indigo-600 px-4 py-2 text-white disabled:opacity-50"
        disabled={busy || upload.busy || upload.hasFailures || !question.trim()}>
        {busy ? "요청 중" : hasAttachments ? "첨부 파일과 질문 남기기" : "Mock 분석 요청"}
      </button>
    </form>
    {attachedQuestions.length > 0 && <section aria-live="polite" className="space-y-2">
      <h2 className="font-semibold">이 화면에 남긴 파일 질문</h2>
      {attachedQuestions.map((item) => (
        <article key={item.id} className="space-y-2 rounded border border-indigo-100 bg-indigo-50 p-3">
          <p className="whitespace-pre-wrap wrap-anywhere">{item.question}</p>
          <QuestionFiles files={item.files} />
        </article>
      ))}
    </section>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {result && <div className="space-y-3">
      <h2 className="font-semibold">예정 처리 단계</h2><p>{result.stages.join(" → ")}</p>
      <h2 className="font-semibold">SQL 예시 (미실행)</h2><SqlViewer sql={result.sql_example}/><ValidationResult/>
      <h2 className="font-semibold">가상 조회 결과</h2><DataTable rows={result.rows}/><p>{result.summary}</p>
    </div>}
  </section>;
}
