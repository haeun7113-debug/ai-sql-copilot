import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMenuAccess, useSession } from "../hooks/useSession";
import HomeBackground from "./HomeBackground";
import "./Home.css";

const Home = () => {
  const { member, loading, checkingAccess } = useSession();
  const { isStaff, isSignedIn } = getMenuAccess(member, loading || checkingAccess);
  const [activeVisual, setActiveVisual] = useState<"cube" | "example">("cube");
  const [hasSwitched, setHasSwitched] = useState(false);

  const selectVisual = (visual: "cube" | "example") => {
    if (visual === activeVisual) return;
    setHasSwitched(true);
    setActiveVisual(visual);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHasSwitched(true);
      setActiveVisual((current) => (current === "cube" ? "example" : "cube"));
    }, 10_000);
    return () => window.clearTimeout(timer);
  }, [activeVisual]);

  return (
    <div className="home-page">
      {/* Hero : 표준 사전 소개와 자동 전환되는 시각 요소 */}
      <section className="home-hero relative">
        <div className="home-hero__backdrop" aria-hidden="true">
          <svg className="home-hero__trails" viewBox="0 0 1440 640" preserveAspectRatio="none" focusable="false">
            <defs>
              <linearGradient id="home-trail-line" x1="0" x2="1">
                <stop stopColor="#a5b4fc" stopOpacity="0" />
                <stop offset=".5" stopColor="#818cf8" stopOpacity=".55" />
                <stop offset="1" stopColor="#67e8f9" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[
              "M-60 420 C240 290 420 520 700 380 S1120 230 1510 360",
              "M-40 150 C230 260 460 90 720 220 S1210 430 1500 210",
              "M-20 570 C290 440 540 630 820 500 S1240 580 1500 470",
            ].map((path, index) => (
              <g key={path}>
                <path d={path} fill="none" stroke="url(#home-trail-line)" strokeWidth="1.5" />
                <path
                  className="home-hero__trail-flow"
                  style={{ animationDelay: `${index * -3}s` }}
                  d={path}
                  fill="none"
                  stroke={index === 1 ? "#67cce9" : "#818cf8"}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray="3 28"
                />
              </g>
            ))}
          </svg>
        </div>
        <div className="home-hero__inner">
          <div className="home-hero__copy">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-3 py-1 text-sm font-semibold text-indigo-600">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              데이터 표준 관리 서비스
            </span>

            <h1 className="mt-5 text-6xl font-extrabold leading-[1.12] tracking-tight text-slate-900">
              메타데이터
              <br />
              <span className="relative inline-block">
                <span className="relative z-10">표준 사전</span>
                <span className="absolute bottom-1 left-0 h-4 w-full -rotate-1 bg-indigo-200/70" />
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">
              컬럼명을 만들 때 쓰는 표준 단어와 용어를 등록하고 관리합니다. 등록된 단어를 조합해 용어를 만들고, 실제 DB
              컬럼이 표준을 따르는지 확인할 수 있습니다.
            </p>

            {isStaff && (
              <div className="home-hero__actions mt-8 flex items-center gap-5">
                <Link
                  to="/dict/terms/write"
                  className="rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600"
                >
                  용어 만들기
                </Link>

                <Link
                  to="/dict/words"
                  className="text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition hover:decoration-indigo-500"
                >
                  표준 단어 둘러보기 →
                </Link>
              </div>
            )}
          </div>
          <div data-cycle-started={hasSwitched} className="home-visual" aria-label="메타데이터 표준 사전 소개">
            <div
              className="home-visual__slide home-visual__slide--cube"
              data-active={activeVisual === "cube"}
              aria-hidden={activeVisual !== "cube"}
            >
              <HomeBackground />
            </div>
            <div
              className="home-visual__slide home-visual__slide--example"
              data-active={activeVisual === "example"}
              aria-hidden={activeVisual !== "example"}
            >
              <article className="home-visual__example-card w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.15)]">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900">용어 조합 예시</p>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600">
                    자동 생성
                  </span>
                </div>

                <p className="mt-5 text-xs font-medium text-slate-400">선택한 단어</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                    고객 <span className="font-mono text-slate-400">CUST</span>
                  </span>
                  <span className="text-slate-300">→</span>
                  <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                    주문 <span className="font-mono text-slate-400">ORD</span>
                  </span>
                  <span className="text-slate-300">→</span>
                  <span className="rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-indigo-700">
                    아이디 <span className="font-mono text-indigo-400">ID</span>
                    <span className="ml-1.5 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      도메인
                    </span>
                  </span>
                </div>

                <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                  <span className="h-px flex-1 bg-slate-200" />
                  조합 결과
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                  <div className="flex px-4 py-3">
                    <dt className="w-24 shrink-0 text-slate-500">논리명</dt>
                    <dd className="font-medium text-slate-900">고객_주문_아이디</dd>
                  </div>
                  <div className="flex px-4 py-3">
                    <dt className="w-24 shrink-0 text-slate-500">물리명</dt>
                    <dd className="font-mono font-semibold text-indigo-600">CUST_ORD_ID</dd>
                  </div>
                  <div className="flex px-4 py-3">
                    <dt className="w-24 shrink-0 text-slate-500">데이터타입</dt>
                    <dd className="font-mono text-slate-900">NUMBER(10)</dd>
                  </div>
                  <div className="flex px-4 py-3">
                    <dt className="w-24 shrink-0 text-slate-500">설명</dt>
                    <dd className="text-slate-700">주문을 넣은 고객을 구별하기 위한 고유 번호</dd>
                  </div>
                </dl>

                <p className="mt-4 text-xs text-slate-400">타입·사이즈는 마지막 도메인 단어(아이디)를 따릅니다.</p>
              </article>
            </div>
            <div className="home-visual__controls" role="group" aria-label="시각 요소 선택">
              <button
                type="button"
                aria-label="데이터 큐브 보기"
                aria-pressed={activeVisual === "cube"}
                onClick={() => selectVisual("cube")}
              />
              <button
                type="button"
                aria-label="용어 조합 예시 보기"
                aria-pressed={activeVisual === "example"}
                onClick={() => selectVisual("example")}
              />
            </div>
          </div>
        </div>
      </section>

      {isStaff && (
        <>
          {/* 이용 방법 : 단어 등록 → 용어 생성 → 스키마 점검 순서 (가로 3단) */}
          <section className="mt-16">
            <h2 className="text-sm font-semibold text-slate-400">이용 방법</h2>

            <ol className="mt-6 grid gap-8 sm:grid-cols-3">
              <li className="border-t-2 border-slate-900 pt-5">
                <span className="font-mono text-sm text-slate-400">STEP 1</span>
                <h3 className="mt-1 text-lg font-bold">표준 단어 등록</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  논리명과 물리명을 입력하고 중복·금지어 확인을 거쳐 등록합니다.
                </p>
                <Link
                  to="/dict/words/write"
                  className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
                >
                  단어 등록하기 →
                </Link>
              </li>

              <li className="border-t-2 border-slate-900 pt-5">
                <span className="font-mono text-sm text-slate-400">STEP 2</span>
                <h3 className="mt-1 text-lg font-bold">표준 용어 생성</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  등록된 단어를 순서대로 선택하면 용어명과 데이터 타입이 자동으로 채워집니다.
                </p>
                <Link
                  to="/dict/terms/write"
                  className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
                >
                  용어 만들기 →
                </Link>
              </li>

              <li className="border-t-2 border-indigo-600 pt-5">
                <span className="font-mono text-sm text-indigo-400">STEP 3</span>
                <h3 className="mt-1 text-lg font-bold">스키마 점검</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  실제 DB 컬럼과 표준 용어를 비교해 표준에 맞지 않는 컬럼을 확인합니다.
                </p>
                <Link to="/dict/schema" className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline">
                  스키마 비교하기 →
                </Link>
              </li>
            </ol>
          </section>

          {/* 목차 : 사전 메뉴 바로가기 */}
          <section className="mt-16">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-slate-400">Index</h2>

            <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
              <Link to="/dict/words" className="group flex items-center gap-6 py-5 transition hover:bg-white">
                <span className="w-28 shrink-0 pl-2">
                  <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-500 transition group-hover:bg-indigo-50 group-hover:text-indigo-600">
                    WORD
                  </span>
                </span>
                <div className="flex-1">
                  <h3 className="font-bold">표준 단어</h3>
                  <p className="text-sm text-slate-500">용어를 이루는 가장 작은 단위</p>
                </div>
                <span className="pr-2 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600">
                  →
                </span>
              </Link>

              <Link to="/dict/terms" className="group flex items-center gap-6 py-5 transition hover:bg-white">
                <span className="w-28 shrink-0 pl-2">
                  <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-500 transition group-hover:bg-indigo-50 group-hover:text-indigo-600">
                    TERM
                  </span>
                </span>
                <div className="flex-1">
                  <h3 className="font-bold">표준 용어</h3>
                  <p className="text-sm text-slate-500">단어를 조합해 만든 컬럼 용어</p>
                </div>
                <span className="pr-2 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600">
                  →
                </span>
              </Link>

              <Link to="/dict/forbiddenWord" className="group flex items-center gap-6 py-5 transition hover:bg-white">
                <span className="w-28 shrink-0 pl-2">
                  <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-500 transition group-hover:bg-red-50 group-hover:text-red-500">
                    FORBIDDEN
                  </span>
                </span>
                <div className="flex-1">
                  <h3 className="font-bold">금지어 사전</h3>
                  <p className="text-sm text-slate-500">표준으로 쓰면 안 되는 단어</p>
                </div>
                <span className="pr-2 text-slate-300 transition group-hover:translate-x-1 group-hover:text-red-500">→</span>
              </Link>

              <Link to="/dict/schema" className="group flex items-center gap-6 py-5 transition hover:bg-white">
                <span className="w-28 shrink-0 pl-2">
                  <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-500 transition group-hover:bg-indigo-50 group-hover:text-indigo-600">
                    SCHEMA
                  </span>
                </span>
                <div className="flex-1">
                  <h3 className="font-bold">스키마 비교</h3>
                  <p className="text-sm text-slate-500">DB 컬럼이 표준을 지키는지 확인</p>
                </div>
                <span className="pr-2 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600">
                  →
                </span>
              </Link>

              <Link to="/dict/erd" className="group flex items-center gap-6 py-5 transition hover:bg-white">
                <span className="w-28 shrink-0 pl-2">
                  <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-500 transition group-hover:bg-indigo-50 group-hover:text-indigo-600">
                    ERD
                  </span>
                </span>
                <div className="flex-1">
                  <h3 className="font-bold">스키마 ERD</h3>
                  <p className="text-sm text-slate-500">수집한 테이블과 컬럼 구조를 한눈에 확인</p>
                </div>
                <span className="pr-2 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600">
                  →
                </span>
              </Link>
            </div>
          </section>
        </>
      )}

      {/* Community : 한 줄 안내 */}
      {isSignedIn && (
        <section className="mt-16 flex flex-col gap-4 rounded-2xl bg-slate-900 px-8 py-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-300">
            표준 정책이 바뀌면 공지로 알려드려요. 궁금한 점은 자유게시판에 남겨주세요.
          </p>
          <div className="flex shrink-0 gap-3 text-sm font-semibold">
            <Link
              to="/dict/notices"
              className="rounded-full bg-white px-4 py-2 text-slate-900 transition hover:bg-indigo-100"
            >
              공지사항
            </Link>
            <Link
              to="/dict/free-boards"
              className="rounded-full border border-white/20 px-4 py-2 transition hover:bg-white/10"
            >
              자유게시판
            </Link>
          </div>
        </section>
      )}
    </div>
  );
};

export default Home;
