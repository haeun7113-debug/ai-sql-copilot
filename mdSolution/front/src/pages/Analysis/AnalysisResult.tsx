import { Link } from "react-router-dom";
    export default function AnalysisResult() {
      return <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-6"><h1 className="text-2xl font-bold">데이터 분석 및 시각화</h1><p>기능 8: 통계 계산, 차트 추천 및 근거 검증</p><p className="text-sm text-slate-600">개발 예정 — 실제 기능 및 권한 관리는 미구현 상태입니다.</p><Link to="/ai/chat" className="text-indigo-600">AI 채팅으로 이동</Link></section>;
    }
