import { useEffect, useState } from "react";
import { getFreeBoard } from "../apis/freeBoardApi";
import { getErrorMessage } from "../utils/getErrorMessage";
import type { FreeBoard } from "../types/freeBoard";

// "이 글을 이미 봤음" 을 sessionStorage 에 저장할 때 쓰는 이름
// 목록(FreeBoardList)에서 제목을 누르면 이 기록을 지워서 → 조회수를 다시 셈
export const getViewedKey = (id: string | number) => `free-board-viewed-${id}`;

// 자유게시판 글 1개 조회 훅
// board 가 null 이면 → 아직 못 가져왔거나, 없는 글
const useFreeBoard = (id: string | undefined) => {
  const [board, setBoard] = useState<FreeBoard | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;
      try {
        setLoading(true);
        // 목록에서 들어올 때만 조회수를 셈 (목록에서 누르면 "봤음" 기록이 지워져 있음)
        // 수정 취소·저장 후 돌아오기, 새로고침, 뒤로가기로 다시 열면 조회수 그대로
        // sessionStorage : 탭마다 따로 저장되고, 탭을 닫으면 지워짐
        const viewedKey = getViewedKey(id);
        const firstView = !sessionStorage.getItem(viewedKey);
        const serverData = await getFreeBoard(id, firstView); // 처음 보는 글이면 조회수 +1
        sessionStorage.setItem(viewedKey, "1"); // 불러오기에 성공했을 때만 "봤음" 기록
        setBoard(serverData);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  return { board, loading, error };
};

export default useFreeBoard;
