import PasswordInput from "../../components/PasswordInput";
import "./ProfilePage.css";
import { formatPhone } from "../../utils/formatPhone";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { changePassword, ROLE_LABELS, sendEmailCode, verifyCurrentPassword } from "../../apis/memberApi";
import type { Role } from "../../apis/memberApi";
import { useSession } from "../../hooks/useSession";
import { getErrorMessage } from "../../utils/getErrorMessage";

const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-indigo-500";
const buttonClass = "rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50";

export default function ProfilePage() {
  const { member, savePhone, saveEmail } = useSession();
  const [phone, setPhone] = useState(formatPhone(member?.phone ?? ""));
  const [email, setEmail] = useState(member?.email ?? "");
  const [verified, setVerified] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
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
    void run("phone", async () => { await savePhone(phone.trim()); setEditingPhone(false); }, "전화번호가 변경되었습니다.");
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
        setEditingEmail(false);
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

  if (!verified) return (
    <section className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-2xl font-bold">내정보 본인 확인</h1>
      <p className="mt-2 text-sm text-slate-600">현재 비밀번호를 입력해 주세요.</p>
      <form className="mt-4 space-y-3" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const password = String(new FormData(form).get("password") ?? "");
        void run("verify", async () => {
          await verifyCurrentPassword(password);
          form.reset();
          setVerified(true);
        }, "");
      }}>
        <label className="block text-sm font-medium">현재 비밀번호
          <PasswordInput className={inputClass} name="password" autoComplete="current-password" required maxLength={1024} />
        </label>
        {feedback("verify")}
        <button className={buttonClass} disabled={!!pending}>확인</button>
        <Link to="/" className="ml-3 text-sm text-indigo-600">취소</Link>
      </form>
    </section>
  );

  return (
    <div className="profile-page mx-auto max-w-2xl space-y-6">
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
          <dt className="text-slate-500">권한</dt>
          <dd><span className="profile-role">{ROLE_LABELS[(member.auth ?? "C") as Role]} 권한</span></dd>
        </dl>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">전화번호</h2>
        <p className="profile-description">연락받을 휴대전화 번호를 관리합니다.</p>
        {!editingPhone ? <div className="profile-contact">
          <p className="profile-phone">{member.phone ? formatPhone(member.phone) : "등록된 전화번호가 없습니다."}</p>
          <button type="button" className={buttonClass} onClick={() => { setPhone(formatPhone(member.phone ?? "")); setEditingPhone(true); }}>전화번호 변경</button>
        </div> : <form onSubmit={savePhoneNumber} className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            전화번호
            <input
              className={inputClass}
              type="tel"
              autoComplete="tel"
              placeholder="010-1234-5678"
              maxLength={13}
              value={phone}
              onChange={(event) => setPhone(formatPhone(event.target.value))}
            />
          </label>
          {feedback("phone")}
          <button className={buttonClass} disabled={!!pending || phone.trim() === formatPhone(member.phone ?? "")}>
            전화번호 저장
          </button>
          <button type="button" className="ml-3 text-sm text-indigo-600" disabled={!!pending} onClick={() => setEditingPhone(false)}>취소</button>
        </form>}
        {!editingPhone && feedback("phone")}
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">이메일</h2>
        <p className="profile-description">이메일 변경 시 새 주소로 본인 인증을 진행합니다.</p>
        {!editingEmail ? <div className="profile-contact">
          <p>{member.email || "등록된 이메일이 없습니다."}</p>
          <button type="button" className={buttonClass} onClick={() => { setEmail(member.email ?? ""); setCode(""); setCodeSent(false); setEditingEmail(true); }}>이메일 변경</button>
        </div> : <>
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
        <button type="button" className="mt-3 text-sm text-indigo-600" disabled={!!pending} onClick={() => { setEditingEmail(false); setCode(""); setCodeSent(false); }}>취소</button>
        </>}
        <div className="mt-3">{feedback("email")}</div>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">비밀번호 변경</h2>
        <p className="profile-description">현재 비밀번호를 확인한 후 새 비밀번호로 변경합니다.</p>
        <form onSubmit={savePassword} className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            현재 비밀번호
            <PasswordInput
              className={inputClass}
              name="current"
              autoComplete="current-password"
              required
              maxLength={1024}
            />
          </label>
          <label className="block text-sm font-medium">
            새 비밀번호 (10자 이상)
            <PasswordInput
              className={inputClass}
              name="next"
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={1024}
            />
          </label>
          <label className="block text-sm font-medium">
            새 비밀번호 확인
            <PasswordInput
              className={inputClass}
              name="confirm"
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
