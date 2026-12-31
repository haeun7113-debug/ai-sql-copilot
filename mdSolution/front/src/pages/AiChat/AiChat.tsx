import { Link } from "react-router-dom";
import { useFileUpload } from "../../hooks/useFileUpload";
import { getMenuAccess, useSession } from "../../hooks/useSession";
import FileUploader from "../../components/upload/FileUploader";
import CopilotPanel from "../../components/CopilotPanel";
import { copilotTasks } from "../../utils/copilotTasks";
import type { CopilotTask } from "../../apis/copilotApi";

export default function AiChat() {
  const upload = useFileUpload();
  const { member, loading, checkingAccess } = useSession();
  const { isStaff } = getMenuAccess(member, loading || checkingAccess);
  const tasks: CopilotTask[] = isStaff ? ["word", "term", "schema", "erd", "sql", "analysis", "report", "forbidden"] : ["sql", "analysis", "report"];
  return <section className="space-y-5">
    <header><h1 className="text-2xl font-bold text-slate-900">AI 업무 도우미</h1><p className="mt-2 text-sm text-slate-600">업무를 선택하거나 바로 질문해보세요. 질문에 맞는 화면에서 이어갈 수 있어요.</p></header>
    <nav aria-label="업무별 도우미" className="grid grid-cols-2 gap-3 sm:grid-cols-4">{tasks.map(task => <Link key={task} to={copilotTasks[task].path} className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-800 hover:border-indigo-300 hover:bg-indigo-50">{copilotTasks[task].label} <span className="float-right text-indigo-600">→</span></Link>)}</nav>
    <CopilotPanel task="chat" title="어떤 업무를 도와드릴까요?" placeholder="예: 고객아이디에 대해 알려줘" />
    <details className="rounded-xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer text-sm font-medium text-slate-700">첨부 파일 미리보기</summary><p className="my-3 text-xs text-slate-500">파일은 이 화면에서만 미리볼 수 있어요. 파일 내용은 AI 질문에 포함되지 않습니다.</p><FileUploader upload={upload} /></details>
  </section>;
}
