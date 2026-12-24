import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { putWord } from "../../apis/wordApi";
import WordForm from "../../components/WordForm";
import type { WordCreate } from "../../types/word";
import { getDictErrorMessage } from "../../utils/getDictErrorMessage";

// 단어 등록 페이지에서 사용할 함수 만들어야함
// api 함수중에 putWord 함수를 사용해야함
// 필요한 매개변수, WordCreate 형식의 데이터
// 등록이 완료되면 WordList 페이지로 이동해줘야함
// 논리명, 물리명, 구분, 데이터타입, 설명 필수
// 사이즈는 date, timestamp, clob이면 선택 하지 않도록 하기

const WordWrite = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const size = Number(searchParams.get("size")) || 10;
  const [errorMessage, setErrorMessage] = useState("");

  const onSubmit = async (newWord: WordCreate) => {
    setErrorMessage("");
    try {
      const serverData = await putWord(newWord);
      console.log(`ID ${serverData} 단어가 등록되었습니다`);
      navigate(`/dict/words?page=${1}&size=${size}`);
    } catch (error) {
      setErrorMessage(getDictErrorMessage(error));
    }
  };

  return (
    <div>
      {/* Form */}
      <WordForm onSubmit={onSubmit} />
      {errorMessage && <p className="mt-4 text-sm text-red-600" role="alert">{errorMessage}</p>}
    </div>
  );
};

export default WordWrite;
