import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { updateForbiddenWord } from "../../apis/forbiddenWordApi";
import ForbiddenWordForm from "../../components/ForbiddenWordForm";
import useForbiddenWord from "../../hooks/useForbiddenWord";
import type { ForbiddenWordUpSert } from "../../types/forbiddenWord";
import { getMenuAccess, useSession } from "../../hooks/useSession";

const ForbiddenWordEdit = () => {
  const { member, loading: sessionLoading, checkingAccess } = useSession();
  const { isMaster } = getMenuAccess(member, sessionLoading || checkingAccess);
  const navigate = useNavigate();

  const { id } = useParams();

  const [searchParams] = useSearchParams();

  
  const currentPage = Number(searchParams.get("page")) || 1;
  const size = Number(searchParams.get("size")) || 10;

  const { forbiddenWord, loading } = useForbiddenWord(id);

  const onUpdate = async (targetForbiddenWord: ForbiddenWordUpSert) => {
    if (!id) return;
    const result = await updateForbiddenWord(id, targetForbiddenWord);
    console.log("수정된 금지어", result);
    navigate({
      pathname: "/dict/forbiddenWord",
      search: `?page=${currentPage}&size=${size}`,
    });
  };

  if (loading || sessionLoading || checkingAccess) {
    return <p>게시글을 불러오는 중입니다.</p>;
  }

  if (!isMaster || !forbiddenWord.can_edit) {
    return <p role="alert">금칙어 수정은 마스터만 가능합니다. 금칙어 목록에서 검색·조회해주세요.</p>;
  }

  return (
    <div>
      {/* Form */}
      <ForbiddenWordForm onSubmit={onUpdate} forbiddenWord={forbiddenWord} />
    </div>
  );
};

export default ForbiddenWordEdit;
