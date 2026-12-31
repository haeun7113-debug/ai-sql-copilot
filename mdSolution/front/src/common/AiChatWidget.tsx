import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { FiMessageCircle, FiSend, FiX } from "react-icons/fi";
import { QuestionFiles } from "../components/upload/AttachmentList";
import FileUploader from "../components/upload/FileUploader";
import { useFileUpload } from "../hooks/useFileUpload";
import type { AttachedQuestion } from "../types/file";
import "./AiChatWidget.css";
import { askCopilot } from "../apis/copilotApi";
import { getDictErrorMessage } from "../utils/getDictErrorMessage";
import type { CopilotResult } from "../apis/copilotApi";
import CopilotReply from "../components/CopilotReply";
import { relatedQuestions } from "../utils/copilotTasks";
import { useLocation } from "react-router-dom";

const WidgetVisibility = createContext<((visible: boolean) => void) | null>(null);

export function AiWidgetHost({ children, memberId }: { children: ReactNode; memberId?: number }) {
  const [visible, setVisible] = useState(false);
  const location = useLocation();
  return (
    <WidgetVisibility.Provider value={setVisible}>
      {children}
      {memberId !== undefined && <WidgetPanel key={`${memberId}-${location.key}`} visible={visible} />}
    </WidgetVisibility.Provider>
  );
}

export default function AiChatWidget() {
  const setVisible = useContext(WidgetVisibility);
  useLayoutEffect(() => {
    setVisible?.(true);
    return () => setVisible?.(false);
  }, [setVisible]);
  return null;
}

function WidgetPanel({ visible }: { visible: boolean }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [questions, setQuestions] = useState<(AttachedQuestion & { time: string; answer?: string; result?: CopilotResult; error?: string })[]>([]);
  const [busy, setBusy] = useState(false);
  const upload = useFileUpload();
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);

  useEffect(() => {
    if (open) textInputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const body = bodyRef.current;
    body?.scrollTo({ top: body.scrollHeight, behavior: "smooth" });
  }, [questions, busy]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = question.trim();
    if (busy || upload.busy || upload.hasFailures || (!text && !upload.attachments.length)) return;
    const files = upload.takeAttachments();
    const item = {
      id: ++nextId.current,
      question: text,
      attachment_ids: files.map((file) => file.id),
      files,
      time: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }),
    };
    setQuestions((current) => [...current, item]);
    setQuestion("");
    if (!text) return;
    setBusy(true);
    try {
      const history = questions.filter(entry => entry.answer && entry.result?.mode !== "guide").map(entry => ({ question: entry.question, answer: entry.answer! }));
      const result = await askCopilot("chat", text, "", undefined, history);
      setQuestions((current) => current.map((entry) => entry.id === item.id ? { ...entry, answer: result.answer, result } : entry));
    } catch (cause) {
      setQuestions((current) => current.map((entry) => entry.id === item.id ? { ...entry, error: getDictErrorMessage(cause) } : entry));
    } finally { setBusy(false); }
  };

  const handleQuestionKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const closePanel = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  return (
    <div className="ai-widget" hidden={!visible}>
      {open && (
        <section
          id="ai-widget-panel"
          className="ai-widget__panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="ai-widget-title"
          onKeyDown={(event) => { if (event.key === "Escape") closePanel(); }}
        >
          <header className="ai-widget__header">
            <span className="ai-widget__header-icon" aria-hidden="true"><FiMessageCircle /></span>
            <div>
              <h2 id="ai-widget-title">AI 도우미</h2>
              <p>메타데이터 표준 사전 질문</p>
            </div>
            <button type="button" className="ai-widget__close" aria-label="채팅창 닫기" onClick={closePanel}><FiX /></button>
          </header>

          <div className="ai-widget__body" ref={bodyRef}>
            <div className="ai-widget__notice" role="status">
              <span className="ai-widget__status-dot" aria-hidden="true" />
              <div>
                <strong>Qwen 업무 도우미</strong>
                <p>관련 질문은 이어서 물어보세요. 최근 4개 문답을 참고하며 다른 업무는 해당 화면으로 안내해요. 개인정보는 입력하지 마세요. 첨부 파일은 미리보기용입니다.</p>
              </div>
            </div>
            {questions.length === 0 ? (
              <div className="ai-widget__empty">
                <FiMessageCircle aria-hidden="true" />
                <p>고객아이디처럼 궁금한 업무 개념을 질문해보세요.</p>
              </div>
            ) : (
              <div className="ai-widget__messages" aria-live="polite">
                {questions.map((item) => (
                  <article className="ai-widget__message" key={item.id}>
                    {item.question && <p>{item.question}</p>}
                    {item.files.length > 0 && <QuestionFiles files={item.files} />}
                    {item.result && <div className="mt-3 rounded bg-indigo-50 p-3 text-sm"><CopilotReply result={item.result} question={item.question} /></div>}
                    {item.error && <p role="alert" className="mt-2 text-sm text-red-700">{item.error}</p>}
                    <time>{item.time}</time>
                  </article>
                ))}
              </div>
            )}
            {busy && <p role="status" className="p-3 text-sm text-indigo-700">Qwen이 답변하고 있어요…</p>}
            {questions.some(item => item.answer) && <div className="flex flex-wrap gap-2 p-3">{relatedQuestions.map(text => <button type="button" key={text} disabled={busy} onClick={() => { setQuestion(text); textInputRef.current?.focus(); }} className="rounded-full border px-3 py-2 text-xs">{text}</button>)}<button type="button" disabled={busy} onClick={() => { setQuestions([]); setQuestion(""); }} className="px-2 text-xs text-slate-500">새 대화</button></div>}
            <FileUploader upload={upload} />
          </div>

          <form className="ai-widget__composer" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="ai-widget-question">질문 입력</label>
            <textarea
              ref={textInputRef}
              id="ai-widget-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={handleQuestionKeyDown}
              rows={3}
              maxLength={2000}
              disabled={busy}
              placeholder="표준 단어, 용어, 스키마에 대해 질문을 작성하세요"
            />
            <div className="ai-widget__toolbar">
              <span>Enter로 질문 보내기</span>
              <button type="submit" className="ai-widget__submit"
                disabled={busy || upload.busy || upload.hasFailures || (!question.trim() && !upload.attachments.length)}
                aria-label="질문 남기기" title="질문 남기기"><FiSend /></button>
            </div>
          </form>
        </section>
      )}
      <button
        ref={launcherRef}
        type="button"
        className="ai-widget__launcher"
        aria-label={open ? "AI 도우미 닫기" : "AI 도우미 열기"}
        aria-expanded={open}
        aria-controls={open ? "ai-widget-panel" : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <FiX aria-hidden="true" /> : <FiMessageCircle aria-hidden="true" />}
      </button>
    </div>
  );
}
