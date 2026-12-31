import { Link } from "react-router-dom";
import FileUploader from "../../components/upload/FileUploader";
import { useFileUpload } from "../../hooks/useFileUpload";
import CopilotPanel from "../../components/CopilotPanel";

export default function AnalysisResult() {
  const upload = useFileUpload(true);
  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-2xl font-bold">데이터 분석 및 시각화</h1>
      <p className="text-sm text-slate-600">업로드한 파일의 미리보기, 결측값, 중복 행, 숫자형 컬럼의 기초 통계를 확인하세요.</p>
      <h2 className="font-semibold">내 파일</h2>
      <CopilotPanel task="analysis" title="Qwen 통계 해석" placeholder="개인정보가 없는 집계 통계와 질문을 입력하세요. 예: 전체 100건 중 결측 12건입니다. 품질 점검 방향을 설명해줘." />
      <FileUploader upload={upload} />
      {!upload.loading && !upload.error && !upload.attachments.length && (
        <p className="text-sm text-slate-600">보관 중인 파일이 없습니다.</p>
      )}
      <Link to="/ai/chat" className="text-sm text-indigo-700">AI 채팅으로 이동</Link>
    </section>
  );
}
