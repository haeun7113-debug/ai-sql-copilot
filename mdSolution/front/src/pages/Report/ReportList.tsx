import { Link } from "react-router-dom";
import CopilotPanel from "../../components/CopilotPanel";

export default function ReportList() {
  return <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
    <h1 className="text-2xl font-bold">보고서 초안</h1>
    <p className="text-sm text-slate-600">비식별 집계 통계와 분석 내용을 입력하면 Qwen이 보고서 초안을 작성합니다. 초안은 이 화면에만 표시되며 보고서 보관 기능은 아직 제공하지 않습니다.</p>
    <CopilotPanel task="report" title="Qwen 보고서 작성" placeholder="보고서 목적, 비식별 집계 통계, 관찰 결과와 한계를 입력하세요." />
    <Link to="/ai/chat" className="text-indigo-600">AI 채팅으로 이동</Link>
  </section>;
}
