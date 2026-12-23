import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ROLE_LABELS } from "../apis/memberApi";
import { getMenuAccess, useSession } from "../hooks/useSession";
import { getErrorMessage } from "../utils/getErrorMessage";
import AiChatWidget from "./AiChatWidget";

// 상단 메뉴 : 현재 보고 있는 메뉴면 강조
const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive
    ? "rounded-md bg-indigo-50 px-3 py-2 font-semibold text-indigo-600"
    : "rounded-md px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900";

const AppLayout = () => {
  const { member, loading, checkingAccess, signOut } = useSession();
  const checking = loading || checkingAccess;
  const { isMaster, isStaff, isSignedIn } = getMenuAccess(member, checking);
  const navigate = useNavigate();
  const path = useLocation().pathname.toLowerCase();
  const isDictionaryPage = ["/dict/forbiddenword", "/dict/words", "/dict/terms", "/dict/schema", "/dict/erd"].some(
    (base) => path === base || path.startsWith(`${base}/`),
  );
  const showChatWidget = (isSignedIn && path === "/") || (isStaff && isDictionaryPage);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const handleLogout = async () => {
    setSigningOut(true);
    setLogoutError("");
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch (error) {
      setLogoutError(getErrorMessage(error));
    } finally {
      setSigningOut(false);
    }
  };
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className={`mx-auto grid min-h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6 ${isSignedIn ? "lg:grid-cols-[auto_minmax(0,1fr)_auto]" : ""}`}>
          <NavLink to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm text-white">
              md
            </span>
            mdSolution
          </NavLink>

          {/* 검색어·페이지 없이 이동 → 항상 각 메뉴의 초기화면 */}
          {isSignedIn && (
            <nav className="order-3 col-span-2 flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap text-sm lg:order-none lg:col-span-1">
              <NavLink to="/dict/notices" className={navClass}>
                공지사항
              </NavLink>
              <NavLink to="/dict/free-boards" className={navClass}>
                자유게시판
              </NavLink>

              {isStaff && (
                <>
                  <span className="mx-2 h-4 w-px shrink-0 bg-slate-200" />

                  <NavLink to="/dict/forbiddenWord" className={navClass}>
                    금지어 사전
                  </NavLink>
                  <NavLink to="/dict/words" className={navClass}>
                    표준 단어
                  </NavLink>
                  <NavLink to="/dict/terms" className={navClass}>
                    표준 용어
                  </NavLink>
                  <NavLink to="/dict/schema" className={navClass}>
                    스키마 비교
                  </NavLink>
                  <NavLink to="/dict/erd" className={navClass}>
                    ERD
                  </NavLink>
                </>
              )}
              <NavLink to="/ai/chat" className={navClass}>
                AI 분석
              </NavLink>
              {isStaff && (
                <NavLink to="/ai/models" className={navClass}>
                  AI 모델 관리
                </NavLink>
              )}
              {isMaster && (
                <NavLink to="/admin/users" className={navClass}>
                  회원 관리
                </NavLink>
              )}
            </nav>
          )}
          {isSignedIn && member ? (
            <details className="relative justify-self-end text-sm">
              <summary className="flex cursor-pointer list-none items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100">
                내 정보 <span className="max-w-20 truncate font-normal">{member.user_nm}</span>
                <span aria-hidden="true">▾</span>
              </summary>
              <div className="absolute right-0 z-20 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
                  <dt className="text-slate-500">이름</dt>
                  <dd className="break-words">{member.user_nm}</dd>
                  <dt className="text-slate-500">아이디</dt>
                  <dd className="break-words">{member.user_id}</dd>
                  <dt className="text-slate-500">직급</dt>
                  <dd>{ROLE_LABELS[isMaster ? "M" : isStaff ? "D" : "C"]}</dd>
                  <dt className="text-slate-500">이메일</dt>
                  <dd className="break-words">{member.email ?? "미등록"}</dd>
                  <dt className="text-slate-500">전화번호</dt>
                  <dd className="break-words">{member.phone ?? "미등록"}</dd>
                </dl>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
                  <Link
                    to="/me"
                    onClick={(event) => {
                      const menu = event.currentTarget.closest("details");
                      if (menu) menu.open = false;
                    }}
                    className="font-semibold text-indigo-600"
                  >
                    내 정보
                  </Link>
                  <button
                    type="button"
                    disabled={signingOut}
                    onClick={handleLogout}
                    className="font-semibold text-slate-700"
                  >
                    {signingOut ? "로그아웃 중" : "로그아웃"}
                  </button>
                </div>
              </div>
            </details>
          ) : checking ? (
            <span className="justify-self-end text-sm text-slate-500" role="status">
              로그인 확인 중…
            </span>
          ) : (
            <div className="flex max-w-[8rem] flex-wrap items-center justify-end gap-2 text-sm font-semibold min-[380px]:max-w-none">
              <Link to="/signup" className="whitespace-nowrap rounded-md border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-100">
                회원가입
              </Link>
              <Link to="/login" className="whitespace-nowrap rounded-md bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700">
                로그인
              </Link>
            </div>
          )}
        </div>
        {logoutError && (
          <p className="px-6 pb-2 text-right text-sm text-red-700" role="alert">
            {logoutError}
          </p>
        )}
      </header>

      {/* Content */}
      <main className="mx-auto max-w-6xl px-6 py-10">
        {/* URL 에 따라 달라질 부분 */}
        <Outlet />
      </main>

      {showChatWidget && <AiChatWidget />}

      {/* Footer */}
      <footer className="mt-20 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-8 text-center text-sm text-slate-400">
          © 2026 mdSolution. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

export default AppLayout;
