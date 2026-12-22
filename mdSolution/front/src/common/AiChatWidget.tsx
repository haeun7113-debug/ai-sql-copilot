import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import { FiFileText, FiImage, FiMessageCircle, FiPaperclip, FiSend, FiX } from "react-icons/fi";
import "./AiChatWidget.css";

type Attachment = {
  id: number;
  file: File;
  name: string;
  size: number;
  previewUrl?: string;
};

type LocalQuestion = {
  id: number;
  text: string;
  attachments: Attachment[];
  time: string;
};

const formatSize = (size: number) =>
  size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${Math.round(size / 1024)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;

export default function AiChatWidget() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [questions, setQuestions] = useState<LocalQuestion[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const previewUrls = useRef<string[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    if (open) textInputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const body = bodyRef.current;
    body?.scrollTo({ top: body.scrollHeight, behavior: "smooth" });
  }, [questions]);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const addFiles = (files: FileList | null, imagesOnly = false) => {
    if (!files) return;
    const selected = Array.from(files)
      .filter((file) => !imagesOnly || file.type.startsWith("image/"))
      .map((file) => {
        const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
        if (previewUrl) previewUrls.current.push(previewUrl);
        return { id: ++nextId.current, file, name: file.name, size: file.size, previewUrl };
      });
    setAttachments((current) => [...current, ...selected]);
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    addFiles(event.target.files, true);
    event.target.value = "";
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    addFiles(event.target.files);
    event.target.value = "";
  };

  const removeAttachment = (id: number) => {
    const removed = attachments.find((attachment) => attachment.id === id);
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
    setAttachments((current) => current.filter((attachment) => attachment.id !== id));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = question.trim();
    if (!text && attachments.length === 0) return;
    setQuestions((current) => [...current, {
      id: ++nextId.current,
      text,
      attachments,
      time: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }),
    }]);
    setQuestion("");
    setAttachments([]);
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
    <div className="ai-widget">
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
                <strong>AI 모델 연결 전</strong>
                <p>질문과 첨부 파일은 이 화면에만 표시됩니다. 서버로 전송되거나 AI 답변이 생성되지는 않습니다.</p>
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
                    {item.text && <p>{item.text}</p>}
                    {item.attachments.map((attachment) => (
                      <div className="ai-widget__message-file" key={attachment.id}>
                        {attachment.previewUrl ? <img src={attachment.previewUrl} alt={attachment.name} /> : <FiFileText aria-hidden="true" />}
                        <span>{attachment.name}</span>
                      </div>
                    ))}
                    <time>{item.time}</time>
                  </article>
                ))}
              </div>
            )}
          </div>

          <form className="ai-widget__composer" onSubmit={handleSubmit}>
            {attachments.length > 0 && (
              <div className="ai-widget__attachments" aria-label="첨부한 파일">
                {attachments.map((attachment) => (
                  <div className="ai-widget__attachment" key={attachment.id}>
                    {attachment.previewUrl ? <img src={attachment.previewUrl} alt="" /> : <FiFileText aria-hidden="true" />}
                    <span title={attachment.name}>{attachment.name} <small>{formatSize(attachment.size)}</small></span>
                    <button type="button" aria-label={`${attachment.name} 첨부 제거`} onClick={() => removeAttachment(attachment.id)}><FiX /></button>
                  </div>
                ))}
              </div>
            )}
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
              <input ref={imageInputRef} className="sr-only" type="file" accept="image/*" multiple onChange={handleImageChange} tabIndex={-1} aria-hidden="true" />
              <input ref={fileInputRef} className="sr-only" type="file" multiple onChange={handleFileChange} tabIndex={-1} aria-hidden="true" />
              <button type="button" className="ai-widget__tool" aria-label="이미지 첨부" title="이미지 첨부" onClick={() => imageInputRef.current?.click()}><FiImage /></button>
              <button type="button" className="ai-widget__tool" aria-label="파일 첨부" title="파일 첨부" onClick={() => fileInputRef.current?.click()}><FiPaperclip /></button>
              <span>Enter로 질문 남기기</span>
              <button type="submit" className="ai-widget__submit" disabled={!question.trim() && attachments.length === 0} aria-label="질문 남기기" title="질문 남기기"><FiSend /></button>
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