import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { FiMessageCircle, FiSend, FiX } from "react-icons/fi";
import { QuestionFiles } from "../components/upload/AttachmentList";
import FileUploader from "../components/upload/FileUploader";
import { useFileUpload } from "../hooks/useFileUpload";
import type { AttachedQuestion } from "../types/file";
import "./AiChatWidget.css";

const WidgetVisibility = createContext<((visible: boolean) => void) | null>(null);

export function AiWidgetHost({ children, memberId }: { children: ReactNode; memberId?: number }) {
  const [visible, setVisible] = useState(false);
  return (
    <WidgetVisibility.Provider value={setVisible}>
      {children}
      {memberId !== undefined && <WidgetPanel key={memberId} visible={visible} />}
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
  const [questions, setQuestions] = useState<(AttachedQuestion & { time: string })[]>([]);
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
  }, [questions]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = question.trim();
    if (upload.busy || upload.hasFailures || (!text && !upload.attachments.length)) return;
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
                <strong>첨부 파일 미리보기</strong>
                <p>업로드한 파일과 기초 통계를 확인할 수 있습니다. 질문은 이 화면에 임시로 남습니다.</p>
              </div>
            </div>
            {questions.length === 0 ? (
              <div className="ai-widget__empty">
                <FiMessageCircle aria-hidden="true" />
                <p>텍스트로 질문하거나 이미지·파일을 첨부해 보세요.</p>
              </div>
            ) : (
              <div className="ai-widget__messages" aria-live="polite">
                {questions.map((item) => (
                  <article className="ai-widget__message" key={item.id}>
                    {item.question && <p>{item.question}</p>}
                    {item.files.length > 0 && <QuestionFiles files={item.files} />}
                    <time>{item.time}</time>
                  </article>
                ))}
              </div>
            )}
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
              maxLength={4000}
              placeholder="표준 단어, 용어, 스키마에 대해 질문을 작성하세요"
            />
            <div className="ai-widget__toolbar">
              <span>Enter로 질문 남기기</span>
              <button type="submit" className="ai-widget__submit"
                disabled={upload.busy || upload.hasFailures || (!question.trim() && !upload.attachments.length)}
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
