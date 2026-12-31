import { Link } from "react-router-dom";
import CopilotPanel from "../../components/CopilotPanel";

export default function SqlHistory() {
  return <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
    <h1 className="text-2xl font-bold">SQL 도우미</h1>
    <p className="text-sm text-slate-600">테이블·컬럼 정의와 조회 목적을 입력하면 SQL 초안과 설명을 제공합니다. 실행·권한 검증·기록 저장은 제공하지 않습니다.</p>
    <CopilotPanel task="sql" title="Qwen SQL 작성·설명" placeholder="예: 가상 스키마 SALES(REGION VARCHAR2, AMOUNT NUMBER)에서 지역별 합계를 조회하는 SELECT를 작성해줘." />
    <Link to="/ai/chat" className="text-indigo-600">AI 채팅으로 이동</Link>
  </section>;
}
