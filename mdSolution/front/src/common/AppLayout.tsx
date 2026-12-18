import { NavLink, Outlet } from "react-router-dom";

// 상단 메뉴 : 현재 보고 있는 메뉴면 강조
const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive
    ? "rounded-md bg-indigo-50 px-3 py-2 font-semibold text-indigo-600"
    : "rounded-md px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900";

const AppLayout = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <NavLink
            to="/"
            className="flex items-center gap-2 text-xl font-bold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm text-white">
              md
            </span>
            mdSolution
          </NavLink>

          {/* 검색어·페이지 없이 이동 → 항상 각 메뉴의 초기화면 */}
          <nav className="flex items-center gap-1 text-sm">
            <NavLink to="/dict/notices" className={navClass}>
              공지사항
            </NavLink>
            <NavLink to="/dict/free-boards" className={navClass}>
              자유게시판
            </NavLink>

            <span className="mx-2 h-4 w-px bg-slate-200" />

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
            <NavLink to="/ai/chat" className={navClass}>AI 분석</NavLink>
          </nav>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-6xl px-6 py-10">
        {/* URL 에 따라 달라질 부분 */}
        <Outlet />
      </main>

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
