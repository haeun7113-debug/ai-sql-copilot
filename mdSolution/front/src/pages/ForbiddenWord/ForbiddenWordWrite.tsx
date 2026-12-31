import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getMenuAccess, useSession } from "../../hooks/useSession";
import { putForbiddenWord } from "../../apis/forbiddenWordApi";
import ForbiddenWordForm from "../../components/ForbiddenWordForm";
import type { ForbiddenWordUpSert } from "../../types/forbiddenWord";

const ForbiddenWordWrite = () => {
  const { member, loading, checkingAccess } = useSession();
  const { isMaster } = getMenuAccess(member, loading || checkingAccess);
  if (loading || checkingAccess) return <p role="status">권한 확인 중…</p>;
  if (!isMaster) return <section><p>금칙어 등록은 마스터만 가능합니다.</p><Link to="/dict/forbiddenWord" className="text-indigo-600">금칙어 검색으로 이동</Link></section>;
  return <ForbiddenWordWriteForm />;
};

const ForbiddenWordWriteForm = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const size = Number(searchParams.get("size")) || 10;

  // submit 시 실행할 함수
  const onSubmit = async (forbiddenWord: ForbiddenWordUpSert) => {
    if (!forbiddenWord.logical_nm.trim() || !forbiddenWord.physical_nm.trim()) {
      alert("논리명과 물리명을 입력해주세요");
      return;
    }

    // 입력에 대한 결과
    const result = await putForbiddenWord(forbiddenWord);
    console.log(result);
    navigate(`/dict/forbiddenWord?page=${1}&size=${size}`);
  };

  return (
    <div>
      <ForbiddenWordForm onSubmit={onSubmit} />
    </div>
  );
};

export default ForbiddenWordWrite;
