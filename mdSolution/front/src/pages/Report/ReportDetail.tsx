import { Link } from "react-router-dom";
export default function ReportDetail() {
  return <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
    <h1 className="text-2xl font-bold">보고서 상세</h1>
    <p className="text-sm text-slate-600">저장된 보고서 조회 기능은 아직 제공하지 않습니다. 보고서 화면에서 Qwen으로 초안을 작성할 수 있습니다.</p>
    <Link to="/ai/reports" className="text-indigo-600">보고서 초안 작성으로 이동</Link>
  </section>;
}
