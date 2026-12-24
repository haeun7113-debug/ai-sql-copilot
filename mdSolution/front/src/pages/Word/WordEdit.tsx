import { useNavigate, useParams } from "react-router-dom";
import { updateWord } from "../../apis/wordApi";
import WordForm from "../../components/WordForm";
import useWord from "../../hooks/useWord";
import type { WordUpdate } from "../../types/word";

// 단어 수정 하는 함수들을 작성해서 WordForm에 정보 뿌려주면 WordForm에서 그걸 가지고 페이지를 렌더링해줄것

const WordEdit = () => {
  // 수정 로직 짜기. 일단 현재 수정할 단어의 정보를 가져와서 처리하는 함수 짜면 됨
  // url 정보들 긁어오기, ID+params => useWord의 훅 사용해서 데이터 가져오기
  // 가져올 params: 다시보니까 없음, useWord는 단어의 id만 필요함
  // 수정하는 함수 작성해야 함, 그것만 WordForm에 넘기면 될거 같음
  // 수정을 저장하면 wordDetail로 이동해서 수정된 거 확인되게 해줘야함 -> navigate 사용
  // 수정하다가 취소하면 저장하지 않고 wordDetail 페이지로 이동 -> 온 곳으로 되돌아가기
  // 바뀐게 없으면 저장 버튼 비활성화하기. 저장버튼 = 수정버튼
  // 중요! Date, Timestamp, clob 고르면 data_size칸 비활성화해서 입력 막기

  const { id } = useParams();
  const navigate = useNavigate();

  const { data: word, loading } = useWord(Number(id));
  // 여기서 word는 WordResponse 타입

  // update => updateWord(id, data) 사용해야 함.
  // data:WordUpdate 타입
  // 수정인 경우는 기존 데이터를 그대로 input 항목에 보여줌 => 원하는 부분만 지우고 수정하도록

  // 빈칸 체크는 자식의 onSubmit에서 하고 있음
  const onUpdate = async (word: WordUpdate) => {
    try {
      const serverResult = await updateWord(Number(id), word);
      console.log(`단어 ${id} 수정 완료 :`, serverResult);
      navigate(`/dict/words/${id}`);
    } catch (error) {
      console.log(error);
    }
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  if (!word.can_edit) {
    return <p role="alert">본인이 등록한 자료만 수정할 수 있습니다. 기존 공용 자료는 관리자에게 문의하세요.</p>;
  }

  return (
    <div>
      {/* Form : 나중에 useWord 로 받아온 word 를 넘겨주기 */}
      <WordForm word={word} onSubmit={onUpdate} />
    </div>
  );
};

export default WordEdit;
