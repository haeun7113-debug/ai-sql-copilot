import type { CopilotTask } from "../apis/copilotApi";

export const copilotTasks: Record<CopilotTask, { label: string; path: string; examples: string[] }> = {
  chat: { label: "업무 질문", path: "/ai/chat", examples: ["표준 단어와 표준 용어의 차이를 알려줘", "고객아이디에 대해 알려줘"] },
  word: { label: "표준 단어", path: "/dict/words", examples: ["고객아이디에 대해 알려줘", "표준 단어의 약어는 어떻게 정하나요?"] },
  term: { label: "표준 용어", path: "/dict/terms", examples: ["표준 용어 조합 규칙을 알려줘", "도메인 단어는 어디에 배치하나요?"] },
  forbidden: { label: "금칙어 검색", path: "/dict/forbiddenWord", examples: [] },
  schema: { label: "스키마 비교", path: "/dict/schema", examples: ["스키마 비교에서 불일치는 어떻게 수정하나요?", "수정 우선순위를 설명해줘"] },
  erd: { label: "ERD", path: "/dict/erd", examples: ["ERD에서 PK와 FK를 설명해줘", "테이블 관계는 어떤 근거로 판단하나요?"] },
  sql: { label: "SQL 도우미", path: "/ai/sql", examples: ["SQL JOIN의 종류를 설명해줘", "쿼리 작성에 필요한 정보를 알려줘"] },
  analysis: { label: "데이터 분석", path: "/ai/analysis", examples: ["결측값 비율을 어떻게 해석하나요?", "데이터 분석에 필요한 집계 항목을 알려줘"] },
  report: { label: "보고서", path: "/ai/reports", examples: ["분석 보고서 목차를 제안해줘", "보고서에 한계와 후속 조치를 어떻게 쓰나요?"] },
};

export const relatedQuestions = ["방금 내용을 예시로 설명해줘", "더 자세히 설명해줘", "방금 내용에서 주의할 점은?"];
