import { useEffect, useRef, useState, type FormEvent } from "react";
import api from "../apis/axiosInstance";
import { getDictErrorMessage } from "../utils/getDictErrorMessage";

type SearchResult = {
  items: { id: number; logical_nm: string; physical_nm: string; des: string; reason: string }[];
  message: string;
  notice?: string;
  candidate_count: number;
  truncated: boolean;
};

export default function ForbiddenAiSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery.slice(0, 200));
  const [searchedQuery, setSearchedQuery] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (busy || text.length < 2) return;
    const controller = new AbortController(); active.current = controller;
    setBusy(true); setError("");
    try {
      const response = await api.post<SearchResult>("/dict/forbiddenWord/ai-search", { query: text }, { signal: controller.signal, timeout: 50000 });
      setResult(response.data); setSearchedQuery(text);
    } catch (cause) { if (!controller.signal.aborted) setError(getDictErrorMessage(cause)); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }

  return <section aria-labelledby="forbidden-ai-title" aria-busy={busy} className="mb-6 rounded-xl border border-indigo-100 bg-indigo-50/50 p-5">
    <h2 id="forbidden-ai-title" className="text-lg font-semibold text-slate-900">AI 금칙어 검색</h2>
    <p id="forbidden-ai-help" className="mt-1 text-sm text-slate-600">찾고 싶은 단어를 설명하면 Qwen이 검색어를 해석해 등록된 금칙어를 찾아요. 개인정보는 입력하지 마세요.</p>
    {initialQuery && !result && <p className="mt-2 text-sm text-indigo-700">가져온 질문을 확인하고 검색해주세요.</p>}
    <form onSubmit={search} className="mt-4 flex flex-col gap-2 sm:flex-row">
      <label htmlFor="forbidden-ai-query" className="sr-only">찾고 싶은 금칙어</label>
      <input id="forbidden-ai-query" value={query} onChange={event => { setQuery(event.target.value); setError(""); }} minLength={2} maxLength={200} required disabled={busy} aria-describedby="forbidden-ai-help" placeholder="예: 고객을 구분하는 아이디 관련 금칙어 찾아줘" className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm focus:border-indigo-500 disabled:opacity-60" />
      <button type="submit" disabled={busy || query.trim().length < 2} className="rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "검색 중…" : "AI 검색"}</button>
    </form>
    <p className="mt-2 text-xs text-slate-500">아래 일반 검색과 별도로 검색합니다. 검색 결과는 실제 등록된 이름과 정의입니다.</p>
    {busy && <p role="status" className="mt-3 text-sm text-indigo-700">관련 금칙어를 찾고 있어요.</p>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {result && <div aria-live="polite" className="mt-4 space-y-3">
      <p className="text-sm font-semibold text-slate-800">“{searchedQuery}” 검색 결과</p><p className="text-sm text-slate-600">{result.message}</p>
      {result.notice && <p role="status" className="text-sm text-amber-800">{result.notice}</p>}
      {result.truncated && <p className="text-xs text-slate-500">관련 후보 {result.candidate_count}개 안에서 표시했어요. 더 구체적으로 검색해보세요.</p>}
      <ul className="space-y-3">{result.items.map(item => <li key={item.id} className="rounded-lg border border-slate-200 bg-white p-4"><p className="font-semibold text-slate-900">{item.logical_nm} <span className="ml-2 break-all font-mono text-sm text-slate-500">{item.physical_nm}</span></p><p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{item.des}</p></li>)}</ul>
    </div>}
  </section>;
}
