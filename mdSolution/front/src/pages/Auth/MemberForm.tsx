import PasswordInput from "../../components/PasswordInput";
import { formatPhone } from "../../utils/formatPhone";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { checkUserId, signup } from "../../apis/memberApi";
import { BUTTON_BLUE } from "../../common/buttonStyles";
import { useSession } from "../../hooks/useSession";
import { getErrorMessage } from "../../utils/getErrorMessage";

const inputClass = "mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500";

export default function MemberForm({ registration = false }: { registration?: boolean }) {
  const { member, loading, error: sessionError, signIn } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [checkedId, setCheckedId] = useState<string | null>(null);
  const [idMessage, setIdMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    const user_id = value("user_id").trim();
    const password = value("password");
    const password_confirmation = value("password_confirmation");
    if (registration && checkedId !== user_id) {
      setError("아이디 중복확인을 해 주세요.");
      return;
    }
    if (registration && password !== password_confirmation) {
      setError("비밀번호 확인이 일치하지 않습니다.");
      return;
    }
    setError("");
    setPending(true);
    try {
      if (registration) {
        await signup({
          user_id,
          password,
          password_confirmation,
          user_nm: value("user_nm"),
          email: value("email"),
          phone: value("phone"),
        });
        navigate("/login?registered=1", { replace: true });
      } else {
        await signIn(user_id, password);
        navigate("/", { replace: true });
      }
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setPending(false);
    }
  }

  if (loading)
    return (
      <p className="p-6" role="status">
        로그인 확인 중…
      </p>
    );
  if (member) return <Navigate to="/" replace />;
  const message =
    error ||
    (!registration && sessionError) ||
    (params.has("expired") ? "세션이 만료되었습니다. 다시 로그인해 주세요." : "");

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-slate-900">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-2xl font-bold">{registration ? "회원가입" : "로그인"}</h1>
        {params.has("registered") && (
          <p className="mt-3 text-sm text-indigo-700">가입이 완료되었습니다. 로그인해 주세요.</p>
        )}
        {message && (
          <p className="mt-3 text-sm text-red-700" role="alert">
            {message}
          </p>
        )}
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium">
            아이디
            <input className={inputClass} name="user_id" autoComplete="username" required maxLength={50}
              value={userId} disabled={pending} onChange={(event) => {
                setUserId(event.target.value); setCheckedId(null); setIdMessage("");
              }} />
          </label>
          {registration && <div>
            <button type="button" className={BUTTON_BLUE} disabled={pending || !userId.trim()} onClick={async () => {
              const candidate = userId.trim();
              setPending(true); setError(""); setCheckedId(null); setIdMessage("");
              try {
                const available = await checkUserId(candidate);
                setCheckedId(available ? candidate : null);
                setIdMessage(available ? "사용 가능한 아이디입니다." : "이미 사용 중인 아이디입니다.");
              } catch (reason) { setError(getErrorMessage(reason)); }
              finally { setPending(false); }
            }}>아이디 중복확인</button>
            <p className="mt-2 text-sm" role="status">{idMessage}</p>
          </div>}
          <label className="block text-sm font-medium">
            비밀번호 {registration && <span className="text-slate-500">(최소 10자)</span>}
            <PasswordInput
              className={inputClass}
              name="password"
              autoComplete={registration ? "new-password" : "current-password"}
              required
              minLength={registration ? 10 : undefined}
              maxLength={1024}
            />
          </label>
          {registration && (
            <>
              <label className="block text-sm font-medium">
                비밀번호 확인
                <PasswordInput
                  className={inputClass}
                  name="password_confirmation"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={1024}
                />
              </label>
              <label className="block text-sm font-medium">
                이름
                <input className={inputClass} name="user_nm" autoComplete="name" required maxLength={100} />
              </label>
              <label className="block text-sm font-medium">
                이메일 (선택)
                <input className={inputClass} name="email" type="email" autoComplete="email" maxLength={200} />
              </label>
              <label className="block text-sm font-medium">
                전화번호 (선택)
                <input className={inputClass} name="phone" type="tel" autoComplete="tel" maxLength={13} onChange={(event) => { event.target.value = formatPhone(event.target.value); }} />
              </label>
            </>
          )}
          <button className={`${BUTTON_BLUE} w-full`} disabled={pending}>
            {pending ? "처리 중…" : registration ? "회원가입" : "로그인"}
          </button>
        </form>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <Link className="text-sm font-medium text-indigo-600" to={registration ? "/login" : "/signup"}>
            {registration ? "로그인으로 돌아가기" : "회원가입"}
          </Link>
          <Link
            to="/"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            메인페이지로
          </Link>
        </div>
      </section>
    </main>
  );
}
