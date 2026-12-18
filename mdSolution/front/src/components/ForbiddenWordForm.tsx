import { useState } from "react";
// useNavigate: 페이지 이동이나 이전 페이지로 돌아갈때 사용하는 기능
// navigate(-1); 이전 페이지로 돌아간다는 의미
import { useNavigate } from "react-router-dom"; 
import type { ForbiddenWordUpSert } from "../types/forbiddenWord";

const ForbiddenWordForm = ({
  onSubmit,
  forbiddenWord,
}: {
  onSubmit: (forbiddenWord: ForbiddenWordUpSert) => Promise<void>;
  forbiddenWord?: ForbiddenWordUpSert;
}) => {
  // forbiddenWord 들어오면 수정, forbiddenWord 안 들어오면 새글 작성
  const [form, setForm] = useState<ForbiddenWordUpSert>(
    forbiddenWord
      ? { id: forbiddenWord.id,logical_nm: forbiddenWord.logical_nm, physical_nm: forbiddenWord.physical_nm, des: forbiddenWord.des }
      : {
          logical_nm: "",
          physical_nm: "",
          des: "",
        },
  );

  const { logical_nm, physical_nm, des } = form;

  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;

    setForm({
      ...form,
      [name]: value,
    });
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">금지어 단어 {!forbiddenWord ? "등록" : "수정"}</h1>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();

            try {
              await onSubmit(form);
              navigate("/dict/forbiddenWord");
            } catch (error) {
              alert("저장에 실패했습니다.");
            }
          
        }}
        className="rounded-xl border border-slate-200 bg-white p-8"
      >
        {/* 논리명 */}
        <div>
          <label className="mb-2 block text-sm font-semibold">논리명</label>

          <input
            type="text"
            name="logical_nm"
            value={logical_nm}
            placeholder="논리명을 입력하세요"
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {/* 물리명 */}
        <div>
          <label className="mb-2 block text-sm font-semibold">물리명</label>

          <input
            type="text"
            name="physical_nm"
            value={physical_nm}
            placeholder="물리명을 입력하세요"
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {/* 설명 */}
        <div className="mt-6">
          <label className="mb-2 block text-sm font-semibold">설명</label>
          <textarea
            rows={5}
            name="des"
            value={des}
            placeholder="설명을 입력하세요"
            onChange={handleChange}
            className="w-full resize-none rounded-lg border border-slate-200 px-4 py-3 outline-none transition placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {/* Buttons */}
        <div className="mt-8 flex justify-end gap-2">
          <button
            onClick={() => navigate(-1)}
            type="button"
            className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium hover:bg-slate-50"
          >
            취소
          </button>

          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {!forbiddenWord ? "등록" : "수정"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ForbiddenWordForm;
