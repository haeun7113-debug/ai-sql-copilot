import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { changePassword, ROLE_LABELS, sendEmailCode } from "../../apis/memberApi";
import type { Role } from "../../apis/memberApi";
import { useSession } from "../../hooks/useSession";
import { getErrorMessage } from "../../utils/getErrorMessage";

const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-indigo-500";
const buttonClass = "rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50";

export default function ProfilePage() {
  const { member, savePhone, saveEmail } = useSession();
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState("");
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!member) return null;

  const run = async (section: string, action: () => Promise<void>, success: string) => {
    if (pending) return;
    setPending(section);
    setMessages((old) => ({ ...old, [section]: "" }));
    setErrors((old) => ({ ...old, [section]: "" }));
    try {
      await action();
      setMessages((old) => ({ ...old, [section]: success }));
    } catch (error) {
      setErrors((old) => ({ ...old, [section]: getErrorMessage(error) }));
    } finally {
      setPending("");
    }
  };

  const savePhoneNumber = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run("phone", () => savePhone(phone.trim()), "전화번호가 변경되었습니다.");
  };

  const requestCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(
      "email",
      async () => {
        await sendEmailCode(email.trim());
        setCodeSent(true);
      },
      "인증번호를 새 이메일 주소로 보냈습니다. 10분 안에 입력해 주세요.",
    );
  };

  const verifyEmail = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(
      "email",
      async () => {
        await saveEmail(email.trim(), code.trim());
        setCode("");
        setCodeSent(false);
      },
      "이메일이 변경되었습니다.",
    );
  };

  const savePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const current = String(values.get("current") ?? "");
    const next = String(values.get("next") ?? "");
    const confirm = String(values.get("confirm") ?? "");
    if (next !== confirm) {
      setErrors((old) => ({ ...old, password: "새 비밀번호 확인이 일치하지 않습니다." }));
      return;
    }
    void run(
      "password",
      async () => {
        await changePassword(current, next, confirm);
        form.reset();
      },
      "비밀번호가 변경되었습니다.",
    );
  };

  const feedback = (section: string) => (
    <>
      {errors[section] && (
        <p className="text-sm text-red-700" role="alert">
          {errors[section]}
        </p>
      )}
      {messages[section] && (
        <p className="text-sm text-green-700" role="status">
          {messages[section]}
        </p>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link to="/" className="text-sm text-indigo-600">
          ← 메인으로
        </Link>
        <h1 className="mt-3 text-3xl font-bold">내정보</h1>
        <p className="mt-1 text-slate-600">계정 정보와 연락처를 관리합니다.</p>
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">계정 정보</h2>
        <dl className="mt-4 grid grid-cols-[6rem_1fr] gap-y-3 text-sm">
          <dt className="text-slate-500">아이디</dt>
          <dd>{member.user_id}</dd>
          <dt className="text-slate-500">이름</dt>
          <dd>{member.user_nm}</dd>
          <dt className="text-slate-500">직급</dt>
          <dd>{ROLE_LABELS[(member.auth ?? "C") as Role]}</dd>
        </dl>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">전화번호 변경</h2>
        <form onSubmit={savePhoneNumber} className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            전화번호
            <input
              className={inputClass}
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          {feedback("phone")}
          <button className={buttonClass} disabled={!!pending || phone.trim() === (member.phone ?? "")}>
            전화번호 저장
          </button>
        </form>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">이메일 변경</h2>
        <p className="mt-1 text-sm text-slate-500">새 이메일로 받은 6자리 인증번호를 입력하면 변경됩니다.</p>
        <form onSubmit={requestCode} className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            새 이메일
            <input
              className={inputClass}
              type="email"
              autoComplete="email"
              maxLength={200}
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setCodeSent(false);
                setCode("");
              }}
            />
          </label>
          <button
            className={buttonClass}
            disabled={!!pending || !email.trim() || email.trim() === (member.email ?? "")}
          >
            {pending === "email" ? "처리 중" : "인증번호 받기"}
          </button>
        </form>
        {codeSent && (
          <form onSubmit={verifyEmail} className="mt-4 space-y-3">
            <label className="block text-sm font-medium">
              인증번호
              <input
                className={inputClass}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <button className={buttonClass} disabled={!!pending || !/^[0-9]{6}$/.test(code)}>
              인증하고 이메일 변경
            </button>
          </form>
        )}
        <div className="mt-3">{feedback("email")}</div>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">비밀번호 변경</h2>
        <form onSubmit={savePassword} className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            현재 비밀번호
            <input
              className={inputClass}
              name="current"
              type="password"
              autoComplete="current-password"
              required
              maxLength={1024}
            />
          </label>
          <label className="block text-sm font-medium">
            새 비밀번호 (10자 이상)
            <input
              className={inputClass}
              name="next"
              type="password"
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={1024}
            />
          </label>
          <label className="block text-sm font-medium">
            새 비밀번호 확인
            <input
              className={inputClass}
              name="confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={1024}
            />
          </label>
          {feedback("password")}
          <button className={buttonClass} disabled={!!pending}>
            {pending === "password" ? "변경 중" : "비밀번호 변경"}
          </button>
        </form>
      </section>
    </div>
  );
}
