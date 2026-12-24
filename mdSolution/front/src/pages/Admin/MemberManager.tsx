import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  changeRole,
  getMembers,
  ROLE_LABELS,
} from "../../apis/memberApi";

import type {
  Role,
  Member,
} from "../../apis/memberApi";
import MetadataPermissionPanel from "./MetadataPermissionPanel";
import { BUTTON_BLUE, BUTTON_WHITE } from "../../common/buttonStyles";
import { getErrorMessage } from "../../utils/getErrorMessage";

const PAGE_SIZE = 20;
const roles: Role[] = ["M", "D", "C"];

export default function MemberManager() {
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState({ keyword: "", role: "" as Role | "", page: 1 });
  const [data, setData] = useState<Awaited<ReturnType<typeof getMembers>>>();
  const [loading, setLoading] = useState(true);
  const [changing, setChanging] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [permissionMember, setPermissionMember] = useState<Member | null>(null);

  useEffect(() => {
    let active = true;
    getMembers(search.keyword, search.role, search.page, PAGE_SIZE)
      .then((result) => { if (active) setData(result); })
      .catch((reason: unknown) => { if (active) setError(getErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search]);

  function applySearch(next: typeof search) {
    setLoading(true);
    setError("");
    setSearch(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applySearch({ ...search, keyword: keyword.trim(), page: 1 });
  }

  async function update(id: number, role: "C" | "D") {
    setPermissionMember(null);
    setChanging(id);
    setError("");
    try {
      await changeRole(id, role);
      applySearch({ ...search, page: 1 });
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setChanging(null);
    }
  }

  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-bold">회원 관리</h1>
      <dl className="grid grid-cols-3 gap-3">
        {roles.map((role) => (
          <div key={role} className="rounded-lg border border-slate-200 bg-white p-4">
            <dt className="text-sm text-slate-600">{ROLE_LABELS[role]}</dt>
            <dd className="mt-1 text-xl font-semibold">{data?.counts[role] ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
        <label className="text-sm font-medium">
          아이디 또는 이름
          <input className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2" value={keyword} maxLength={100} onChange={(event) => setKeyword(event.target.value)} />
        </label>
        <label className="text-sm font-medium">
          권한
          <select
            className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"
            value={search.role}
            disabled={changing !== null}
            onChange={(event) => applySearch({ ...search, role: event.target.value as Role | "", page: 1 })}
          >
            <option value="">전체</option>
            {roles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </select>
        </label>
        <button className={BUTTON_BLUE} disabled={changing !== null}>검색</button>
      </form>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {loading && <p className="text-sm text-slate-600" role="status">회원을 불러오는 중…</p>}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>{["아이디", "이름", "이메일", "전화번호", "권한", "다른 사람 자료 변경"].map((label) => <th key={label} className="px-4 py-3" scope="col">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {data?.items.map((member) => (
              <tr key={member.id}>
                <td className="px-4 py-3">{member.user_id}</td>
                <td className="px-4 py-3">{member.user_nm}</td>
                <td className="px-4 py-3">{member.email ?? "—"}</td>
                <td className="px-4 py-3">{member.phone ?? "—"}</td>
                <td className="px-4 py-3">
                  {member.auth === "C" || member.auth === "D" ? (
                    <select
                      aria-label={`${member.user_id} 권한`}
                      className="rounded border border-slate-300 px-2 py-1"
                      disabled={loading || changing !== null}
                      value={member.auth}
                      onChange={(event) => void update(member.id, event.target.value as "C" | "D")}
                    >
                      <option value="C">사용자</option>
                      <option value="D">개발자</option>
                    </select>
                  ) : member.auth === "M" ? "마스터" : "권한 없음"}
                </td>
                <td className="px-4 py-3">
                  {member.auth === "D" ? (
                    <button type="button" className={BUTTON_WHITE} disabled={loading || changing !== null}
                      aria-label={`${member.user_id} 다른 사람 자료 변경 권한 설정`}
                      onClick={() => setPermissionMember(member)}>권한 설정</button>
                  ) : member.auth === "M" ? "전체 관리" : "개발자만 부여 가능"}
                </td>
              </tr>
            ))}
            {!loading && data?.items.length === 0 && (
              <tr><td className="px-4 py-5 text-slate-600" colSpan={6}>검색 결과가 없습니다.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {permissionMember && <MetadataPermissionPanel key={permissionMember.id} member={permissionMember} onClose={() => setPermissionMember(null)} />}
      <div className="flex items-center justify-end gap-3">
        <button className={BUTTON_WHITE} disabled={loading || changing !== null || search.page <= 1} onClick={() => applySearch({ ...search, page: search.page - 1 })}>이전</button>
        <span className="text-sm text-slate-600">{search.page} / {Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))}</span>
        <button className={BUTTON_WHITE} disabled={loading || changing !== null || search.page * PAGE_SIZE >= (data?.total ?? 0)} onClick={() => applySearch({ ...search, page: search.page + 1 })}>다음</button>
      </div>
    </section>
  );
}
