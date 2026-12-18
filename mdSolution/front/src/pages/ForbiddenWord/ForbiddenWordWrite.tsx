import { useNavigate, useSearchParams } from "react-router-dom";
import { putForbiddenWord } from "../../apis/forbiddenWordApi";
import ForbiddenWordForm from "../../components/ForbiddenWordForm";
import type { ForbiddenWordUpSert } from "../../types/forbiddenWord";

const ForbiddenWordWrite = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const size = Number(searchParams.get("size")) || 10;

  // submit 시 실행할 함수
  const onSubmit = async (forbiddenWord: ForbiddenWordUpSert) => {
    if (!forbiddenWord.logical_nm.trim() || !forbiddenWord.physical_nm.trim()) {
      alert("논리명과 물리명을 입력해주세요");
      return;
    }

    try {
      alert("금지어 단어 등록2");
      // 입력에 대한 결과
      const result = await putForbiddenWord(forbiddenWord);
      console.log(result);
      navigate(`/dict/forbiddenWord?page=${1}&size=${size}`);
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <div>
      <ForbiddenWordForm onSubmit={onSubmit} />
    </div>
  );
};

export default ForbiddenWordWrite;
