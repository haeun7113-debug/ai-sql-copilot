import {
  MdChevronLeft,
  MdChevronRight,
  MdKeyboardDoubleArrowLeft,
  MdKeyboardDoubleArrowRight,
} from "react-icons/md";

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  start: number;
  end: number;
  // true 면 << >> (이전/다음 묶음) 버튼도 보여줌. 안 넘기면 기존처럼 < > 만
  showGroupButtons?: boolean;
  // 한 묶음에 보이는 페이지 번호 개수 (<< 를 누를 때 몇 칸 앞으로 갈지)
  groupSize?: number;
};

const Pagination = ({
  currentPage,
  totalPages,
  onPageChange,
  start,
  end,
  showGroupButtons = false,
  groupSize = 5,
}: PaginationProps) => {
  if (totalPages < 1) return null;

  // 이전/다음 버튼 공통 스타일
  const arrowClass =
    "flex size-8 cursor-pointer items-center justify-center rounded-lg text-xl text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <nav className="flex items-center justify-center gap-1 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
      {/* 이전 묶음 버튼 : 6~10 보는 중 → 1페이지로, 11~15 보는 중 → 6페이지로 (이전 묶음의 첫 페이지) */}
      {showGroupButtons && (
        <button
          type="button"
          aria-label="이전 페이지 묶음"
          onClick={() => onPageChange(Math.max(1, start - groupSize))}
          disabled={start === 1}
          className={arrowClass}
        >
          <MdKeyboardDoubleArrowLeft />
        </button>
      )}
      {/* 이전 버튼 */}
      <button
        type="button"
        aria-label="이전 페이지"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className={arrowClass}
      >
        <MdChevronLeft />
      </button>
      {/* 페이지 번호 */}
      {Array.from({ length: end - start + 1 }, (_, idx) => {
        const pageNumber = idx + start;
        return (
          <button
            type="button"
            key={pageNumber}
            onClick={() => onPageChange(pageNumber)}
            aria-current={currentPage === pageNumber ? "page" : undefined}
            className={`size-8 cursor-pointer rounded-lg text-sm font-medium tabular-nums transition ${
              currentPage === pageNumber
                ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                : "text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"
            }`}
          >
            {pageNumber}
          </button>
        );
      })}

      {/* 다음 버튼 */}
      <button
        type="button"
        aria-label="다음 페이지"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className={arrowClass}
      >
        <MdChevronRight />
      </button>
      {/* 다음 묶음 버튼 : 1~5 보는 중 → 6페이지로 (6~10 묶음이 보임) */}
      {showGroupButtons && (
        <button
          type="button"
          aria-label="다음 페이지 묶음"
          onClick={() => onPageChange(end + 1)}
          disabled={end === totalPages}
          className={arrowClass}
        >
          <MdKeyboardDoubleArrowRight />
        </button>
      )}
    </nav>
  );
};

export default Pagination;
