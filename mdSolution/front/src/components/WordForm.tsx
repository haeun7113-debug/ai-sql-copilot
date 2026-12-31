import { useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { getAvailability } from "../apis/wordApi";
import useCommonCode from "../hooks/useCommonCodes";
import type { WordCreate, WordResponse } from "../types/word";
import { getDictErrorMessage } from "../utils/getDictErrorMessage";
import CopilotPanel from "./CopilotPanel";

// 서버 schemas/word.py 의 physical_pattern 과 같은 규칙 (영문 2~10자)
const PHYSICAL_PATTERN = /^[A-Za-z]{2,10}$/;
// 논리명 제출 할때 패턴 검사
const LOGICAL_PATTERN = /^[가-힣]+$/;
// 입력중에 실시간 검사용
const LOGICAL_TYPING_PATTERN = /^[가-힣ㄱ-ㅎㅏ-ㅣ]*$/;
// 서버 schemas/word.py 의 DES_MAX_BYTES 와 같은 값 (DB 가 바이트 단위라 한글은 1글자 3바이트)
const DES_MAX_BYTES = 500;
// DB 100바이트 / 한글 3바이트 = 33자 (서버 schemas/word.py 의 max_length 와 같음)
const LOGICAL_MAX_LENGTH = 33;
// 서버 schemas/word.py 의 DATA_SIZE_MAX 와 같은 값 (DB 가 NUMBER(10) 이라 10자리까지)
const DATA_SIZE_MAX = 9_999_999_999;
// 사이즈 없는 데이터 타입 지정
const NO_SIZE_TYPES = ["DATE", "TIMESTAMP", "CLOB"];

const WordForm = ({
  word,
  onSubmit,
}: {
  word?: WordResponse;
  onSubmit: (word: WordCreate) => Promise<void>;
}) => {
  // common_code 테이블에서 값 가져와서 넣어두기
  const { commonCodeData, commonCodeLoading, commonCodeError } = useCommonCode();
  const navigate = useNavigate();
  // 빨간 지적 메세지 관리하기 위한 도구, 등록/수정 버튼 누르고 나서 거부당하는 경우만 뜨게 하기 위해서
  const [submitted, setSubmitted] = useState<boolean>(false);

  // 단어 정보들 폼. 등록이면 -> 다 비워져있어야함.  수정이면 -> 기존 word 상태여야함(그래야 보여주니까)
  const [wordForm, setWordForm] = useState<WordCreate>(
    word
      ? {
          logical_nm: word.logical_nm,
          physical_nm: word.physical_nm,
          data_type: word.data_type,
          data_size: word.data_size,
          domain_yn: word.domain_yn,
          des: word.des,
        }
      : {
          logical_nm: "",
          physical_nm: "",
          data_type: "",
          data_size: null,
          domain_yn: "N",
          des: "",
        },
  );

  const { logical_nm, physical_nm, data_type, data_size, domain_yn, des } = wordForm;

  // data_size 필요없는 타입 선택되면 noSize가 true
  const noSize = NO_SIZE_TYPES.includes(data_type);

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;

    if (name === "physical_nm") {
      setAvailability(false); // 파란색 성공 메세지 끄기
      setErrorMessage(""); // 빨간 오류 메세지 사라지게
    }
    // data_type이 선택되고 선택된 타입이 NO_SIZE_TYPES 일때는 data_size 없는걸로 정함
    // handleChange가 실행되는 순간에는 아직 state가 바뀌기 전이기 때문에 항상 새로운 값인 value로 비교
    if (name === "data_type" && NO_SIZE_TYPES.includes(value)) {
      setWordForm((prev) => ({
        ...prev,
        data_size: null,
      }));
    }

    // input의 value는 항상 문자열 -> 사이즈만 숫자, null로 바꿔서 저장 (data_size 칸에 대한 것)
    if (name === "data_size") {
      setWordForm((prev) => ({
        ...prev,
        data_size: value === "" ? null : Number(value),
      }));
      return;
    }
    setWordForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // 수정할때 입력값 변화 있는지 체크, 등록시는 당연히 false
  const noChange =
    word &&
    word.logical_nm === logical_nm &&
    word.physical_nm === physical_nm.toUpperCase() &&
    word.domain_yn === domain_yn &&
    word.data_type === data_type &&
    word.data_size === data_size &&
    word.des === des;

  // 설명 바이트 길이 : 서버가 앞뒤 공백을 자르고 재니까 똑같이 trim 후 측정
  const desByteLength = new TextEncoder().encode(des.trim()).length;

  // 물리명에서 검사 버튼을 눌렀을때 그 값이 금지어인지 확인해주는 함수를 작성해야 함.
  // 반드시 수정이나 등록버튼을 누르기 전에 검사 버튼을 눌러야만 하게끔 제약 걸어야함
  // checkValidity 함수가 서버에서 겸사결과를 받아옴 => 통과하면 true =>   Availability 라는 변수로 관리
  // 그걸 useState로 관리해서 물리명 검사 통과하지 못하면 저장버튼 비활성화
  // 만약에 물리명을 안 바꾼다면? 검사를 굳이 안해도 저장할수 있어야함
  // 물리명이 바뀌지 않는다면 검사를 굳이 안해도 통과할수 있어야함
  // ==> 물리명이 바뀐다 ==> 검사 버튼으로 검사가 필수
  // availability는 수정할때는 일단 false(물리명이 변경되면 다시 검사하게끔)
  //                등록할때는 항상 false (항상 검사하고 등록하게끔)

  const [availability, setAvailability] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  // 물리명 안 바뀌면 검사 안해도 되게끔 => 물리명이 바뀔때만 검사가 필수여야 함
  // 등록할때는 반드시 검사 필수, || 는 왼쪽이 true면 오른쪽 실행 안함
  const physicalChanged = !word || word.physical_nm !== physical_nm.toUpperCase();

  const checkValidity = async (physicalNm: string) => {
    if (!physicalNm.trim()) {
      setAvailability(false); // 물리명 입력해달라는 메세지 뜸
      return;
    }

    // 물리명의 패턴검사는 서버의 스키마, 라우터에서 하기 때문에 에러 메세지가 서버에서 날라오지 않고 422 에러만 던져줌.
    if (!PHYSICAL_PATTERN.test(physicalNm)) {
      setAvailability(false);
      setErrorMessage("물리명은 영문 2~10자로 입력해주세요.");
      return;
    }

    try {
      const checkAvailable = await getAvailability(physicalNm);
      if (checkAvailable) {
        setAvailability(true); // 파란 메세지 뜸 (사용가능한 물리명)
        setErrorMessage("");
      }
    } catch (error) {
      setAvailability(false); // 파란 메세지 꺼짐
      const errorMessage = getDictErrorMessage(error);
      setErrorMessage(errorMessage); // 빨간색 오류 메세지 뜸
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">단어 {!word ? "등록" : "수정"}</h1>
        <p className="mt-2 text-slate-500">
          {!word ? "새로운 표준 단어를 등록해주세요" : "단어 정보를 수정해주세요"}
        </p>
      </div>

      <CopilotPanel task="word" title="AI 단어 입력 검토" placeholder="입력한 단어의 영문 약어와 설명을 검토해줘"
        context={JSON.stringify(wordForm, null, 2)} />
      <form
        className="rounded-xl border border-slate-200 bg-white p-8"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(true); // 빨간 메세지 켜기
          if (
            !logical_nm.trim() ||
            !LOGICAL_PATTERN.test(logical_nm) || // 제출할때 논리명 패턴 검사 통과해야 함
            !physical_nm.trim() ||
            !data_type ||
            !des.trim() ||
            desByteLength > DES_MAX_BYTES ||
            (!noSize && data_size === null) ||
            (data_size !== null && data_size > DATA_SIZE_MAX)
          )
            return;
          onSubmit(wordForm);
        }}
      >
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              논리명 <span className="text-red-500">*</span>
            </label>

            <input
              type="text"
              name="logical_nm"
              value={logical_nm}
              onChange={handleChange}
              maxLength={LOGICAL_MAX_LENGTH}
              placeholder="예) 고객"
              className="w-full rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />

            {/* 빈칸 에러 메시지 자리 (왼쪽) + 글자 수 표시 (오른쪽) : h-4 로 높이를 미리 잡아둬서 메시지가 떠도 아래 내용이 밀리지 않음 */}
            <div className="mt-2 flex h-4 items-center justify-between text-xs">
              <div>
                {/* 값이 비어 있으면 "" => false, 이걸 반전시키니 true가 됨 */}
                {!logical_nm.trim() ? (
                  <p className="text-red-500">논리명을 입력해주세요.</p>
                ) : (
                  !LOGICAL_TYPING_PATTERN.test(logical_nm) && (
                    <p className="text-red-500">논리명은 공백 없이 한글로만 입력해주세요.</p>
                  )
                )}
              </div>
              <span className="shrink-0 text-slate-400">
                {logical_nm.length} / {LOGICAL_MAX_LENGTH}자
              </span>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              물리명 <span className="text-red-500">*</span>
            </label>

            <div className="flex gap-2">
              <input
                type="text"
                name="physical_nm"
                value={physical_nm}
                onChange={handleChange}
                maxLength={10}
                minLength={2}
                pattern="[A-Za-z]{2,10}"
                placeholder="예) CUST"
                className="w-full rounded-lg border border-slate-200 px-4 py-3 font-mono uppercase outline-none transition placeholder:font-sans placeholder:normal-case placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />

              {/* 물리명 검사 버튼 : form 안이라 type="button" 필수 (없으면 누를 때 폼이 제출됨) */}
              <button
                type="button"
                onClick={() => checkValidity(physical_nm)}
                disabled={!physical_nm.trim()}
                className="shrink-0 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-600 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
              >
                중복·금지어 확인
              </button>
            </div>
            {/* 물리명을 글자 조합만 인정할거냐?   CUST_C 이런것도 물리명으로 인정할건지 고려해야함*/}
            <p className="mt-2 text-xs text-slate-400">
              영문 2~10자로 적어주세요 (대문자로 저장돼요)
            </p>
            {/* 빈칸 / 다른 물리어랑 중복(409) / 금지어(400) 에러 메시지 자리 */}
            <div className="mt-1 h-4">
              {availability && (
                <p className="text-xs text-blue-500">사용가능한 물리명입니다.</p>
              )}
              {!physical_nm.trim() && (
                <p className="text-xs text-red-500">물리명을 입력해주세요.</p>
              )}
              {errorMessage && <p className="text-xs text-red-500">{errorMessage}</p>}
            </div>
          </div>
        </div>

        {/* 도메인 여부 : 목록 탭과 같은 모양의 토글 (선택된 radio 를 peer-checked 로 색칠) */}
        <div className="mt-6">
          <label className="mb-2 block text-sm font-semibold">
            구분 <span className="text-red-500">*</span>
          </label>

          <div className="flex gap-2">
            <label className="cursor-pointer">
              <input
                type="radio"
                name="domain_yn"
                value="N"
                onChange={handleChange}
                checked={domain_yn === "N"} // 수정할 단어의 원래 도메인 상태를 표시해주기 위해
                className="peer sr-only"
              />
              <span className="block rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 peer-checked:border-indigo-600 peer-checked:bg-indigo-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-100">
                일반 단어
              </span>
            </label>

            <label className="cursor-pointer">
              <input
                type="radio"
                name="domain_yn"
                value="Y"
                className="peer sr-only"
                onChange={handleChange}
                checked={domain_yn === "Y"}
              />
              <span className="block rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 peer-checked:border-indigo-600 peer-checked:bg-indigo-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-100">
                도메인 단어
              </span>
            </label>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              데이터타입 <span className="text-red-500">*</span>
            </label>
            <select
              name="data_type"
              value={data_type}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value={""} disabled>
                {commonCodeLoading ? "타입을 불러오는 중..." : "타입을 선택하세요"}
              </option>
              {commonCodeData.dType.map((code, idx) => (
                <option key={idx} value={code.code_val}>
                  {code.code_val}
                </option>
              ))}
            </select>
            {commonCodeError && (
              <p className="mt-2 text-xs text-red-600" role="alert">
                데이터 타입 목록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.
              </p>
            )}
            {!commonCodeLoading && !commonCodeError && commonCodeData.dType.length === 0 && (
              <p className="mt-2 text-xs text-red-600" role="alert">
                등록된 데이터 타입이 없습니다. 관리자에게 공통 코드 등록을 요청해 주세요.
              </p>
            )}

            {/* 등록할때 타입 미선택 */}
            <div className="mt-2 h-4">
              {submitted && data_type === "" && (
                <p className="text-xs text-red-500">데이터타입을 선택해주세요.</p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              사이즈{" "}
              {noSize ? (
                <span className="text-xs font-normal text-slate-400">(없음)</span>
              ) : (
                <span className="text-red-500">*</span>
              )}
            </label>

            {/* DATE, TIMESTAMP, CLOB 선택 시 disabled 로 바꾸기 (disabled 스타일은 이미 들어있음) */}
            {/* disabled되면 기존에 적힌 내용을 다 지워버리기 -> 현재 서버에  if data.data_size is not None 상태라 DB 상태도 처리해야함 -> 서버 고쳐야함 */}
            <input
              type="number"
              name="data_size"
              // value={data_size ? String(data_size) : ""} => 이 경우에 data_size가 0이면 없음으로 취급 => "" => 화면은 빈칸인데 state는 0인 상태 => 서버에는 0이 들어감 => 화면과 STATE 상태가 일치하지 않음
              // 해결방안 : 아래 코드로 적거나 min={1} 추가하기
              // 중요한 점: Input 태그에서 타입이 number 여도 React가 브라우저 input에 넣을때는 숫자를 문자열로 바꿔서 저장해버림
              // 화면(브라우저)의 input은 내용을 문자열로만 보관하니까 결국 문자열로 value가 기록되게 됨.  ===> 이 경우는 직접 타이핑하는경우
              // type="number"는 단지 키보드로 숫자만 치게 하고 위 아래 화살표를 붙여주는 도구이지 타입을 지정하는게 아님.
              // 현재 data_size는 word에서 받은거고 이거는 number 타입임.
              // 따라서 handleChange에서 수정이 발생할때마다 e.target.value 는 항상 문자열로 되버림.
              // 우리의 서버에서 data_size:int. 따라서 우리의 모든 단어의 타입도 data_size:number
              // handleChange에서 이 경우만 따로 나눠서 숫자로 저장해줘야함
              value={data_size ?? ""} // data_size가 null이면 "" (빈칸) 으로 처리
              onChange={handleChange}
              disabled={noSize}
              min={1}
              max={DATA_SIZE_MAX}
              placeholder={noSize ? "" : "예) 100"}
              className="w-full rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 disabled:placeholder:text-slate-400"
            />

            <p className="mt-2 text-xs text-slate-400">
              DATE, TIMESTAMP, CLOB 은 사이즈 없음 · 최대 10자리 숫자
            </p>
            <div className="mt-1 h-4">
              {submitted && !noSize && data_size === null && (
                <p className="text-xs text-red-500">사이즈를 입력해주세요.</p>
              )}
              {data_size !== null && data_size > DATA_SIZE_MAX && (
                <p className="text-xs text-red-500">사이즈는 10자리를 넘을 수 없어요.</p>
              )}
            </div>
          </div>
        </div>

        {/* 설명 - 필수로 채워야 하는 값 */}
        <div className="mt-6">
          <label className="mb-2 block text-sm font-semibold">
            설명 <span className="text-red-500">*</span>
          </label>

          <textarea
            rows={4}
            name="des"
            value={des} 
            onChange={handleChange}
            placeholder="단어의 의미와 단독 사용 시 의미를 입력하세요"
            className="w-full resize-none rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          {/* 에러 메시지 자리 (왼쪽) + 바이트 표시 (오른쪽) */}
          <div className="mt-2 flex h-4 items-center justify-between text-xs">
            <div>
              {submitted && !des.trim() && (
                <p className="text-red-500">설명을 입력해주세요.</p>
              )}
              {desByteLength > DES_MAX_BYTES && (
                <p className="text-red-500">
                  설명은 {DES_MAX_BYTES}바이트를 넘을 수 없어요. (한글 약 166자)
                </p>
              )}
            </div>
            <span
              className={
                desByteLength > DES_MAX_BYTES ? "text-red-500" : "text-slate-400"
              }
            >
              {desByteLength} / {DES_MAX_BYTES} byte
            </span>
          </div>
        </div>

        {/* Buttons */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-6">
          <p className="text-xs text-slate-400">
            <span className="text-red-500">*</span> 표시는 필수 항목
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              // form 태그 안의 button은 type안쓰면 자동으로 submit 타입임. 누르면 자동제출될수 있기 때문에 확인 필수
              // 단어 상세 페이지로 이동하기 = 전 페이지
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium hover:bg-slate-50"
            >
              취소
            </button>

            {/* 바뀐 게 없으면 disabled => 회색 + 클릭 불가 스타일 */}
            <button
              type="submit"
              disabled={noChange || (!availability && physicalChanged)}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:hover:bg-slate-300"
            >
              {!word ? "등록" : "수정"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default WordForm;
