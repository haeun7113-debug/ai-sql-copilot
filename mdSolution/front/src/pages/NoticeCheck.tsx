import { useEffect, useState } from "react";
import api from "../apis/axiosInstance";

type Notice = {
  id: number;
  title: string;
  content: string;
  created_dt: string;
};

const NoticeCheck = () => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      // GET /notices 는 페이지 형태({ items, total, ... })로 내려옴
      .get<{ items: Notice[] }>("/notices")
      .then((res) => setNotices(res.data.items))
      .catch((err) => setError(String(err)));
  }, []);

  if (error) return <p className="p-6 text-red-600">연결 실패: {error}</p>;

  return (
    <div className="p-6">
      <h1 className="mb-4 text-xl font-bold">TB_NOTICE 연결 확인</h1>
      <ul className="space-y-2">
        {notices.map((n) => (
          <li key={n.id} className="rounded border p-3">
            <p className="font-semibold">{n.title}</p>
            <p className="text-sm text-gray-600">{n.content}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default NoticeCheck;
