import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { updateForbiddenWord } from "../../apis/forbiddenWordApi";
import ForbiddenWordForm from "../../components/ForbiddenWordForm";
import useForbiddenWord from "../../hooks/useForbiddenWord";
import type { ForbiddenWordUpSert } from "../../types/forbiddenWord";

const ForbiddenWordEdit = () => {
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

  if (loading) {
    return <p>게시글을 불러오는 중입니다.</p>;
  }

  if (!forbiddenWord.can_edit) {
    return <p role="alert">본인이 등록한 자료만 수정할 수 있습니다. 기존 공용 자료는 관리자에게 문의하세요.</p>;
  }

  return (
    <div>
      {/* Form */}
      <ForbiddenWordForm onSubmit={onUpdate} forbiddenWord={forbiddenWord} />
    </div>
  );
};

export default ForbiddenWordEdit;
