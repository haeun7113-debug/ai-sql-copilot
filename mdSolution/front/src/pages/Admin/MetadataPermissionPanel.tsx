import { useEffect, useState } from "react";
import { getMetadataPermissions, setMetadataPermissions } from "../../apis/memberApi";
import type { Member, MetadataResource } from "../../apis/memberApi";
import { BUTTON_BLUE, BUTTON_WHITE } from "../../common/buttonStyles";
import { getErrorMessage } from "../../utils/getErrorMessage";

const choices: { value: MetadataResource; label: string }[] = [
  { value: "forbidden", label: "금지어 사전 · 전체 수정" },
  { value: "word", label: "표준 단어 · 전체 수정·삭제" },
];

export default function MetadataPermissionPanel({ member, onClose }: { member: Member; onClose: () => void }) {
  const [resources, setResources] = useState<MetadataResource[]>([]);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    getMetadataPermissions(member.id)
      .then((result) => {
        if (!active) return;
        setResources(result.resources);
        setAvailable(result.available);
        if (!result.available) setError(result.message);
      })
      .catch((reason: unknown) => { if (active) setError(getErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [member.id]);

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await setMetadataPermissions(member.id, resources);
      setResources(result.resources);
      setMessage("권한을 저장했습니다. 이후 요청부터 적용됩니다.");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-lg border border-indigo-200 bg-white p-5" aria-labelledby="metadata-permission-title">
      <h2 id="metadata-permission-title" className="text-lg font-bold">{member.user_id} · 다른 사람 자료 변경 권한</h2>
      <p className="text-sm text-slate-600">선택한 사전에서 다른 사람이 등록한 자료도 변경할 수 있습니다. 체크를 해제하고 저장하면 본인 자료만 변경할 수 있습니다.</p>
      <p className="text-sm text-slate-500">표준 용어는 현재 등록·조회만 지원합니다.</p>
      {loading && <p role="status">권한을 확인하는 중…</p>}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {message && <p className="text-sm text-indigo-700" role="status">{message}</p>}
      <fieldset disabled={loading || saving || !available} className="flex flex-wrap gap-5 disabled:opacity-50">
        <legend className="mb-2 text-sm font-semibold">전체 자료 변경을 허용할 사전</legend>
        {choices.map(({ value, label }) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={resources.includes(value)} onChange={(event) => {
              setMessage("");
              setResources((current) => event.target.checked ? [...current, value] : current.filter((item) => item !== value));
            }} />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="flex gap-2">
        <button type="button" className={BUTTON_BLUE} disabled={loading || saving || !available} onClick={() => void save()}>{saving ? "저장 중…" : "권한 저장"}</button>
        <button type="button" className={BUTTON_WHITE} disabled={saving} onClick={onClose}>닫기</button>
      </div>
    </section>
  );
}
