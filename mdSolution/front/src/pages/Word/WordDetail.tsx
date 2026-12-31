import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteWord } from "../../apis/wordApi";
import useWord from "../../hooks/useWord";
import CopilotPanel from "../../components/CopilotPanel";

// useWord라는 훅을 불러와서 디테일 페이지에서 처음만 보여주면 됨
// URL의 /dict/words/:id 로 주소창 이동하면서 페이지 로딩되는 개념이기 때문에 id를 받고 넘기면 됨

const WordDetail = () => {
  const navigate = useNavigate();

  // id만 가져오기
  const { id } = useParams();

  const { data, loading } = useWord(Number(id));
  const {
    id: wordId,
    logical_nm,
    physical_nm,
    data_type,
    data_size,
    domain_yn,
    des,
    created_dt,
    updated_dt,
  } = data;

  const word_created_dt = created_dt.replace("T", " ").split(".")[0];
  const word_updated_dt = updated_dt.replace("T", " ").split(".")[0];

  const onDelete = async (id: number) => {
    try {
      if (confirm("정말로 단어를 삭제하시겠습니까?")) {
        const response = await deleteWord(id);
        console.log(response, "삭제완료");
        navigate("/dict/words?page=1&size=10");
      } else {
        alert("단어 삭제가 취소되었습니다.");
      }
    } catch (error) {
      console.log(error);
    }
  };

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="mb-8 text-sm text-slate-400">
        Home <span className="mx-2">/</span>
        표준 단어 <span className="mx-2">/</span>
        <span className="text-slate-600">단어 상세</span>
      </div>

      <CopilotPanel task="word" title="AI 표준 단어 해설" placeholder="이 단어의 의미와 약어 사용 시 주의점을 설명해줘"
        context={JSON.stringify({ logical_nm, physical_nm, data_type, data_size, domain_yn, des }, null, 2)} />
      {/* 예시 값(고객) : 나중에 서버에서 받은 word 값으로 바꾸기 */}
      <article className="rounded-xl border border-slate-200 bg-white">
        {/* Header */}
        <div className="border-b border-slate-200 px-8 py-8">
          <div className="flex items-center gap-4">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              {logical_nm}
            </h1>
            <span
              className={`whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold ${domain_yn === "N" ? "text-slate-500" : "text-indigo-600"}`}
            >
              {domain_yn === "Y" ? "도메인" : "일반"}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">물리명</span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono font-semibold text-slate-700">
                {physical_nm}
              </span>
            </div>

            <span className="h-4 w-px bg-slate-200" />

            <div className="flex items-center gap-2">
              <span className="text-slate-400">타입</span>
              <span className="font-mono font-medium text-slate-700">{data_type}</span>
            </div>
          </div>
        </div>

        {/* Content */}
        <dl className="divide-y divide-slate-100 px-8 py-4 text-sm">
          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">번호</dt>
            <dd className="text-slate-700">{wordId}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">논리명</dt>
            <dd className="text-slate-700">{logical_nm}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">물리명</dt>
            <dd className="font-mono text-slate-700">{physical_nm}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">도메인 여부</dt>
            <dd className="text-slate-700">{domain_yn}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">데이터타입</dt>
            <dd className="text-slate-700">{data_type}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">사이즈</dt>
            <dd className="text-slate-700">{data_size}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">설명</dt>
            <dd className="leading-7 text-slate-700">{des}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">등록일시</dt>
            <dd className="text-slate-400">{word_created_dt}</dd>
          </div>

          <div className="flex py-4">
            <dt className="w-32 shrink-0 font-medium text-slate-500">수정일시</dt>
            <dd className="text-slate-400">{word_updated_dt}</dd>
          </div>
        </dl>

        {/* Buttons */}
        <div className="flex justify-between border-t border-slate-200 px-8 py-5">
          <Link
            to={`/dict/words`}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50"
          >
            목록
          </Link>

          {data.can_edit && <div className="flex gap-2">
            <Link
              to={`/dict/words/${wordId}/edit`}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50"
            >
              수정
            </Link>

            <button
              className="rounded-lg bg-red-400 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
              onClick={() => {
                if (!wordId) return;
                onDelete(Number(wordId));
              }}
            >
              삭제
            </button>
          </div>}
        </div>
      </article>
    </div>
  );
};

export default WordDetail;
