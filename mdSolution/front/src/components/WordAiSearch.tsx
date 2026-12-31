import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import CopilotPanel from "./CopilotPanel";
import api from "../apis/axiosInstance";
import { getDictErrorMessage } from "../utils/getDictErrorMessage";

type SearchResult = {
  items: { id: number; logical_nm: string; physical_nm: string; des: string; reason: string }[];
  message: string;
  candidate_count: number;
  truncated: boolean;
  notice?: string;
};

export default function WordAiSearch() {
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState("");
  const [searchedQuery, setSearchedQuery] = useState("");

  const search = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || query.trim().length < 2) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await api.post<SearchResult>("/dict/words/ai-search", { query: query.trim() }, { timeout: 95000 });
      setResult(response.data);
      setSearchedQuery(query.trim());
    } catch (cause) {
      setError(getDictErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="word-ai-title" aria-busy={loading} className="mb-8 rounded-xl border border-indigo-100 bg-indigo-50/50 p-5 sm:p-6">
      <h2 id="word-ai-title" className="text-lg font-semibold text-slate-900">AI 단어 검색</h2>
      <p id="word-ai-help" className="mt-1 text-sm text-slate-600">
        필요한 업무 개념을 설명하면 등록된 표준 단어에서 관련 항목을 추천해요. 개인정보는 입력하지 마세요.
      </p>
      <form onSubmit={search} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="word-ai-query" className="sr-only">찾고 싶은 표준 단어 설명</label>
        <input id="word-ai-query" aria-describedby="word-ai-help" value={query}
          onChange={(event) => { setQuery(event.target.value); setError(""); }}
          minLength={2} maxLength={200} required disabled={loading}
          placeholder="예: 고객을 구분하는 번호에 쓸 단어 찾아줘"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 disabled:opacity-60" />
        <button type="submit" disabled={loading || query.trim().length < 2}
          className="rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">
          {loading ? "검색 중…" : "AI 검색"}
        </button>
      </form>
      <p className="mt-2 text-xs text-slate-500">등록 단어를 찾는 검색입니다. 추가 설명이나 다른 업무 질문은 아래 ‘단어 관련 질문하기’를 이용해주세요.</p>
      {loading && <p role="status" className="mt-4 text-sm text-indigo-700">질문을 분석하고 관련 등록 단어를 찾고 있어요.</p>}
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      {result && <div className="mt-5" aria-live="polite">
        <p className="mb-2 text-sm font-semibold text-slate-800">“{searchedQuery}” 검색 결과</p>
        <p className="text-sm text-slate-600">{result.message}</p>
        {result.notice && <p role="status" className="mt-2 text-sm text-amber-800">{result.notice}</p>}
        {result.truncated && <p className="mt-1 text-xs text-slate-500">검색 후보가 많아 {result.candidate_count}개 안에서 추천했습니다. 더 구체적으로 입력하면 결과를 좁힐 수 있어요.</p>}
        <ul className="mt-3 space-y-3">
          {result.items.map((word) => <li key={word.id} className="rounded-lg border border-slate-200 bg-white p-4">
            <Link to={`/dict/words/${word.id}`} className="font-semibold text-indigo-700 hover:underline">{word.logical_nm} <span className="ml-2 font-mono text-sm">{word.physical_nm}</span></Link>
            <p className="mt-2 break-words text-sm text-slate-700">{word.des}</p>
            <p className="mt-2 break-words text-sm text-indigo-700">검색·추천 근거: {word.reason}</p>
          </li>)}
        </ul>
      </div>}
      <details key={`${location.key}-${searchedQuery}`} open={location.state?.copilotDraft?.task === "word" || undefined} className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-indigo-700">{result ? "검색 결과에 대해 더 물어보기" : "단어 관련 질문하기"}</summary>
        <CopilotPanel task="word" title="표준 단어를 함께 살펴볼까요?" placeholder="예: 방금 검색한 단어들의 차이를 설명해줘" context={result ? JSON.stringify({ query: searchedQuery, words: result.items }) : ""} />
      </details>
    </section>
  );
}
