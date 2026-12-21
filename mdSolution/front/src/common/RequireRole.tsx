import { Link, Navigate, Outlet } from "react-router-dom";
import type { Role } from "../apis/memberApi";
import { useSession } from "../hooks/useSession";

export default function RequireRole({ roles }: { roles?: Role[] }) {
  const { member, loading } = useSession();
  if (loading) return <p className="p-6 text-slate-600" role="status">로그인 확인 중…</p>;
  if (!member) return <Navigate to="/login" replace />;
  if (roles && !roles.some((role) => member.auth === role)) {
    return (
      <section className="space-y-3">
        <h1 className="text-2xl font-bold">접근 권한이 없습니다</h1>
        <Link to="/ai/chat" className="text-indigo-600">AI 분석으로 이동</Link>
      </section>
    );
  }
  return <Outlet />;
}
