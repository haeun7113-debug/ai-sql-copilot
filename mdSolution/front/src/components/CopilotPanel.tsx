import { useId, useRef, useEffect, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { askCopilot, type CopilotResult, type CopilotTask } from "../apis/copilotApi";
import { getDictErrorMessage } from "../utils/getDictErrorMessage";
import { copilotTasks, relatedQuestions } from "../utils/copilotTasks";
import CopilotReply from "./CopilotReply";

type Props = { task: CopilotTask; title: string; placeholder: string; context?: string };
type Exchange = { question: string; result: CopilotResult };
export default function CopilotPanel(props: Props) {
  const location = useLocation();
  const incoming = location.state?.copilotDraft;
  const draft = incoming?.task === props.task && typeof incoming.question === "string" ? incoming.question.slice(0, 2000) : "";
  return <Conversation key={`${location.key}-${props.task}`} {...props} draft={draft} />;
}
function Conversation({ task, title, placeholder, draft }: Props & { draft: string }) {
  const id = useId();
  const [question, setQuestion] = useState(draft);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const log = useRef<HTMLDivElement | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [exchanges]);
  function choose(text: string) { setQuestion(text); setError(""); input.current?.focus(); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (busy || text.length < 2) return;
    const controller = new AbortController(); active.current = controller;
    setBusy(true); setError("");
    const history = exchanges.filter(turn => turn.result.mode !== "guide").map(turn => ({ question: turn.question, answer: turn.result.sql ? `SQL 초안 (미실행):\n${turn.result.sql}\n${turn.result.answer}` : turn.result.answer }));
    try {
      const result = await askCopilot(task, text, "", controller.signal, history);
      setExchanges(current => [...current, { question: text, result }].slice(-12)); setQuestion("");
    } catch (cause) { if (!controller.signal.aborted) setError(getDictErrorMessage(cause)); }
    finally { if (!controller.signal.aborted) { setBusy(false); requestAnimationFrame(() => input.current?.focus()); } }
  }
  const last = exchanges[exchanges.length - 1];
  return <section aria-labelledby={`${id}-title`} aria-busy={busy} className="my-5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-indigo-50/60 p-5">
      <div><p className="text-xs font-semibold text-indigo-700">{copilotTasks[task].label} 도우미</p><h2 id={`${id}-title`} className="mt-1 text-lg font-semibold text-slate-900">{title}</h2>
      <p id={`${id}-help`} className="mt-1 text-sm text-slate-600">관련 질문은 이어서 물어보세요. 다른 업무는 알맞은 화면으로 안내해요.</p></div>
      {exchanges.length > 0 && <button type="button" disabled={busy} onClick={() => { setExchanges([]); setQuestion(""); setError(""); input.current?.focus(); }} className="rounded border bg-white px-3 py-2 text-xs text-slate-600 disabled:opacity-50">새 대화</button>}
    </header>
    <div className="space-y-4 p-5">
      {draft && !exchanges.length && <p className="text-sm text-indigo-700">이전 화면의 질문을 가져왔어요. 내용을 확인하고 보내주세요.</p>}
      {!exchanges.length && <div className="flex flex-wrap gap-2">{copilotTasks[task].examples.map(text => <button key={text} type="button" disabled={busy} onClick={() => choose(text)} className="rounded-full border border-indigo-100 px-3 py-2 text-left text-xs text-indigo-700 hover:bg-indigo-50">{text}</button>)}</div>}
      <div ref={log} role="log" aria-label="질문과 답변" aria-live="polite" className="max-h-[36rem] space-y-5 overflow-y-auto">
        {exchanges.map((turn, index) => <article key={index} className="space-y-3"><p className="ml-6 whitespace-pre-wrap break-words rounded-lg bg-slate-100 p-3 text-sm"><span className="mb-1 block text-xs font-semibold text-slate-500">내 질문</span>{turn.question}</p><div className="mr-2 rounded-lg border border-slate-100 p-4"><CopilotReply result={turn.result} question={turn.question} /></div></article>)}
      </div>
      {last && last.result.mode !== "guide" && <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-slate-500">이어서 질문</span>{relatedQuestions.map(text => <button type="button" key={text} disabled={busy} onClick={() => choose(text)} className="rounded-full border px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">{text}</button>)}</div>}
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor={`${id}-question`} className="block text-sm font-medium">{exchanges.length ? "이어서 물어볼 내용" : "궁금한 내용"}</label>
        <textarea ref={input} id={`${id}-question`} aria-describedby={`${id}-help`} value={question} minLength={2} maxLength={2000} required disabled={busy} onChange={event => { setQuestion(event.target.value); setError(""); }} placeholder={placeholder} rows={3} className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus:border-indigo-500 disabled:opacity-60" />
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">최근 4개 문답을 참고해요. 개인정보는 입력하지 마세요.</p><button type="submit" disabled={busy || question.trim().length < 2} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{busy ? "답변 중…" : "질문 보내기"}</button></div>
      </form>
      {busy && <p role="status" className="text-sm text-indigo-700">질문을 확인하고 있어요. 잠시만 기다려주세요.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error} 입력한 질문은 그대로 남아 있어요.</p>}
      <p className="text-xs text-slate-400">대화는 현재 화면에만 남으며 화면을 이동하거나 새로고침하면 초기화됩니다.</p>
    </div>
  </section>;
}
