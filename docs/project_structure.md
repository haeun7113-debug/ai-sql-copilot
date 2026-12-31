# 프로젝트 구조 및 코드 역할

## 금칙어 Qwen 검색 전용 연결 (2026-12-31)

- 호출 흐름: 금칙어 사전 → `mdSolution/front/src/components/ForbiddenAiSearch.tsx` → 인증된 `POST /dict/forbiddenWord/ai-search` → `mdSolution/server/services/forbidden_search.py` → 기존 `services/word_search.py`의 Qwen 클라이언트와 `mdSolution/ai/word_search/inference.py` 검색어 추출 → 고정 ORM의 금칙어 메타데이터 조회. 모델은 검색어 해석에만 사용하고 자유 답변·대체 명칭 추천·등록·수정·SQL 생성은 수행하지 않는다.
- `mdSolution/server/routers/forbiddenWord_router.py`: M/D 전용 검색 경로를 추가했다. 기존 등록/수정의 M 전용 권한은 유지한다. 기존 `schemas/word_search.py`의 검색 입력/결과 계약과 개인정보 패턴 검사를 재사용한다.
- `mdSolution/server/services/forbidden_search.py`: 실제 등록된 금칙어의 이름·약어·정의를 최대 5개 표시한다. 원문 일치를 우선하고 결과가 없으면 모델 확장 검색어를 사용한다. 모델 연결/형식 실패 시 일반 사전 검색으로 대체하며, 검색 실패를 사용 가능 판정으로 표현하지 않는다. 검색 조회만 수행한다.
- `mdSolution/front/src/pages/ForbiddenWord/ForbiddenWordList.tsx`, `components/ForbiddenAiSearch.tsx`: 일반 검색 위에 AI 자연어 검색을 제공한다. 로딩/오류/대체 검색과 실제 등록 정의를 표시하며, 입력 중에도 이전 검색 결과를 유지한다. 다른 업무에서 가져온 질문은 입력창에 채우고 사용자 검색 전에는 전송하지 않는다. 화면 정보 옵션·채팅·편집 버튼은 AI 검색 영역에 추가하지 않았다.
- `mdSolution/server/services/copilot_routing.py`: 금칙어 업무 이동 시 AI 검색 또는 일반 검색을 사용하도록 안내한다.
- `mdSolution/server/tests/test_forbidden_search.py`: 가상 SQLite와 모델 응답으로 실제 정의 유지, 새 항목/추천 생성 방지, 원문 우선, 미검색 안내, 연결 실패 대체, 거절 시 조회 차단, M/D 검색 허용과 C/비로그인·개인정보 입력 차단, D 등록/수정 차단을 검증한다. 아래 과거 기록의 ‘금칙어 화면 모델 제외’는 검색 전용 연결로 대체된다.

## 화면 참고 정보 옵션 제거 (2026-12-31)

- `mdSolution/front/src/components/CopilotPanel.tsx`: 요청에 따라 화면 정보 체크박스, 정보 미리보기, 관련 길이 경고를 제거했다. 질문과 최근 문답만 전송하고 화면 정보 `context`는 빈 문자열로 보낸다. 기존 호출부 호환용 선택적 `context` prop은 유지하지만 전송하지 않는다. 아래 이전 기록의 화면 정보 선택/전송 설명은 이 변경으로 대체된다.
- `mdSolution/server/services/copilot_service.py`: 참고 정보가 없는 질문에 제거된 체크박스를 선택하라고 안내하지 않고, 항목명이나 업무 정의를 질문에 적도록 안내한다.

## 관련 질문과 업무 이동 UI (2026-12-31)

- `mdSolution/front/src/components/CopilotPanel.tsx`: 기능별 도우미를 대화 화면으로 통일했다. 질문 예시, 이전 문답 유지, 관련 질문 버튼, 새 대화, 진행/오류 및 입력 보존을 제공한다. 최근 4개 성공 문답만 다음 요청에 포함하며 업무 안내 응답은 제외한다. SQL 후속 질문에는 미실행 초안도 이력에 포함한다. 화면 정보는 사용자가 확인 후 체크한 경우에만 보낸다. 대화는 서버에 저장하지 않으며 화면 이동/새로고침 시 초기화한다.
- `mdSolution/front/src/components/CopilotReply.tsx`, `utils/copilotTasks.ts`: 사전 검색/AI 답변/업무 안내를 구분하고 고정된 앱 내부 경로로 이동 버튼을 제공한다. 이동은 사용자 클릭으로 수행하며 Router state에는 질문만 넘긴다. 목적지에서 입력 내용을 확인한 후 전송한다. 대화 이력·화면 정보는 다른 업무로 넘기지 않는다.
- `mdSolution/front/src/apis/copilotApi.ts`: 기존 호출에 검증된 형태의 `history`와 `handoff` 계약을 추가했다. 클라이언트도 이력 4개, 각 답변 3,000자 제한을 적용한다.
- `mdSolution/front/src/pages/AiChat/AiChat.tsx`, `common/AiChatWidget.tsx`: 전체 채팅과 플로팅 도우미에서도 후속 질문을 지원한다. 전체 채팅은 계정 권한에 맞는 업무별 이동 카드를 제공한다. 플로팅 도우미는 화면 이동 시 대화를 초기화한다. 파일은 계속 미리보기 전용이며 모델에 전달하지 않는다. 기존 `/query` API는 이전 클라이언트와의 호환성을 위해 남겨두고 새 채팅 UI는 `/assist`를 사용한다.
- `mdSolution/front/src/components/WordAiSearch.tsx`: 검색 결과를 입력 도중 지우지 않고 검색한 문구를 표시한다. 검색 아래 질문 영역을 열어 결과에 대한 설명을 이어 물을 수 있다. 검색 결과 전달도 화면 정보 체크가 필요하다. 다른 화면에서 표준 단어 질문을 가져오면 질문 영역을 펼친다.
- `mdSolution/front/src/pages/ForbiddenWord/ForbiddenWordList.tsx`: 가져온 질문과 검색 방법만 안내한다. 금칙어 페이지는 검색 전용으로 유지하고 등록/수정은 M만 가능하다.
- `mdSolution/server/schemas/copilot.py`: 역할 필드를 받지 않는 질문/답변 쌍 이력을 최대 4개 허용한다. 각 질문 2~2,000자, 답변 1~3,000자이며 개인정보 패턴 검사도 이력에 적용한다. 업무 안내 모드 `guide`와 고정 작업 종류 `handoff`를 추가했다.
- `mdSolution/server/services/copilot_routing.py`: 명시적인 업무명으로 다른 기능 질문을 판별하고 모델/DB 호출 전에 안내한다. 차이 비교 질문은 현재 업무에 남긴다. 일반 사용자에게 사전/스키마 화면 이동 버튼을 반환하지 않는다. ‘그럼 약어는?’ 같은 질문은 앞선 주제를 찾되 ‘그럼 주문번호는?’처럼 새 대상을 지정하면 새 대상을 우선한다. 규칙 기반 판별이므로 모호한 질문은 현재 작업에서 처리한다.
- `mdSolution/server/services/copilot_service.py`, `mdSolution/ai/copilot/inference.py`: 후속 질문의 등록 사실은 사전에서 다시 읽고, 이전 모델 답변을 사실의 근거로 사용하지 않도록 현재 참고 정보를 우선한다. 추론에는 명시적으로 전달된 이력만 제공한다. 생성 SQL의 실행/저장 경로는 추가하지 않았다.
- `mdSolution/server/tests/test_copilot.py`: 이력 길이/개인정보/임의 역할 차단, 다른 업무 안내 시 모델·DB 호출 방지, 권한 없는 이동 차단, 같은 주제 비교 유지, 후속 질문 대상 전환과 최신 사전 정보 사용을 검증한다. 아래의 이전 구현 기록 중 독립 질문·이력 미전달 설명은 이 절의 구현으로 대체된다.
- 실제 Qwen 후속 질문도 가상의 집계(100건 중 결측 12건)로 확인했다. 이전 문답을 전달한 후 ‘그럼 우선 조치는?’에 12%를 참고한 답변이 반환됐고 SQL은 비어 있었다. 업무 데이터·개인정보·운영 DB는 사용하지 않았다. 브라우저 직접 조작 검증은 수행하지 않았다.

## 실제 Qwen 호환성 및 검색 추가 검증 (2026-12-31)

- `mdSolution/ai/word_search/inference.py`: 실제 연결된 서버에서 `max_tokens=2400`은 HTTP 400으로 거절되고 `2048`은 성공함을 확인해 출력 한도를 **2048**로 수정했다. HTTP 400(요청 형식), 401/403(인증), 429(혼잡)을 연결 실패와 구분해 안내하고 오류 응답 스트림을 닫는다. API 키·원시 오류 본문은 사용자에게 노출하지 않는다.
- 실연결 확인: 기존 로컬 터널로 모델 목록, 개인정보가 없는 ‘고객아이디’ 구성 검색어 추출, 가상 단어 후보 추천, 가상 집계(100건 중 결측 12건) 해석을 확인했다. 운영 DB나 업무 레코드는 조회하지 않았다. 이 확인은 현재 연결 환경에서의 기능 점검이며 전체 검색 품질 평가를 의미하지 않는다.
- `mdSolution/server/services/dictionary_search.py`: ID/CD 같은 짧은 영문 약어는 구분된 토큰으로 검색한다. ID 검색에 VALID/PAID가 포함되던 오탐을 막고 CUST_ID의 ID는 유지한다. 영문 일반 문장 속 부분 문자열로 사전 조회가 잘못 실행되지 않도록 질문 분기도 토큰 단위로 판정한다. 고객아이디가 뭐야/고객아이디는 무엇인가요와 같은 질문 어미를 정리한다.
- `mdSolution/server/services/word_search.py`: 원문·고정 동의어의 사전 검색을 우선하며 후보가 없을 때만 모델 확장어를 사용한다. 모델이 관련 없는 동의어를 제안해 기존 직접 일치 결과를 대체하지 못하게 한다. 결과 순서는 사전 이름 관련도순으로 고정하고 모델 응답은 후보 ID에 해당하는 설명에만 사용한다.
- `mdSolution/server/services/copilot_service.py`: 일반 채팅에서도 금칙어·금지어 질문은 실제 금칙어 사전으로 보낸다. `tests/test_word_search.py`, `tests/test_copilot.py`: 지원 토큰 한도, HTTP 400 안내, 짧은 약어 오탐, 잘못된 모델 확장·역순 추천, 질문 어미, 금칙어 검색 분기의 회귀 테스트를 추가했다.

## 검색 정확도 및 금칙어 권한 보완 (2026-12-31, 최신 정책)

- 금칙어는 **M만 등록·수정**, D는 **검색·조회만** 가능하다. 과거 개발자 소유권·권한 부여 기록도 금칙어 변경 권한을 주지 않는다. 아래 변경 이력에서 개발자의 금칙어 등록·본인 자료 수정 허용 설명은 이 정책으로 대체한다.
- `mdSolution/server/routers/forbiddenWord_router.py`, `services/forbiddenWord_service.py`: POST/PUT의 `require_master`와 서비스의 역할 검사를 적용한다. `services/metadata_permissions.py`는 금칙어의 `can_edit`을 마스터에게만 부여한다. `front/src/pages/ForbiddenWord/ForbiddenWordList.tsx`, `ForbiddenWordWrite.tsx`, `ForbiddenWordEdit.tsx`는 등록 버튼·수정 링크·직접 URL 진입도 같은 정책으로 제한한다. 목록의 명명 대안 AI 패널은 제거하고 기존 검색 화면을 유지한다. 검색 입력마다 화면이 위로 이동하던 동작은 페이지 변경 시에만 수행하도록 수정했다.
- `mdSolution/server/services/dictionary_search.py`: 이름/약어/설명만 읽는 고정 ORM 검색을 공통 제공한다. 공백·밑줄·하이픈과 대소문자를 정규화하고 고객/CUST/CUSTOMER, 아이디/식별자/ID 등 제한된 업무 동의어를 확장한다. 아이디와 번호를 무조건 같은 의미로 취급하지 않는다. 정확 일치 → 이름 일치 → 설명 일치 순서로 점수를 계산한 뒤 후보를 제한한다. 단어·용어 각 최대 5개 또는 금칙어 최대 5개를 검색하는 사전 응답은 실제 등록된 이름과 정의를 그대로 표시한다.
- `mdSolution/server/services/word_search.py`, `schemas/word_search.py`, `front/src/components/WordAiSearch.tsx`: 원문 기반 복합어·동의어를 AI 검색어와 함께 사용한다. 정확 일치 단어는 AI 추천에서 누락되어도 유지한다. AI 연결/형식 실패 시 로컬 사전 검색으로 계속하며 `notice`에 대체 검색임을 표시한다. 추천 이후 남은 결과는 관련 텍스트 일치 후보로 채우고 근거를 구분한다.
- `mdSolution/ai/word_search/inference.py`: 한 글자 단어·공백·밑줄·슬래시가 섞인 검색어를 정규화하고 유효한 검색어를 사용한다. 일반/JSON 코드 블록 및 닫힌 선행 think 블록을 처리하며 응답 길이 제한 중단을 구분한다. 출력 토큰 한도는 실제 서버와 호환되는 2,048, temperature는 0으로 설정했다. 원시 응답이나 비밀키는 오류에 포함하지 않는다.
- `mdSolution/server/services/copilot_service.py`, `routers/aiChat_router.py`: M/D의 사전 관련 질문(예: 고객아이디)은 실제 단어·용어 메타데이터를 조회해 `mode=dictionary`로 응답한다. 검색된 사실을 모델이 재작성하지 않으며 미검색을 미등록 확정으로 표현하지 않는다. 일반 사용자 C는 이 조회 경로를 사용하지 않는다. 선택 참고 정보가 있는 검토 요청은 Qwen 해설을 사용하고, 현재 항목 해설을 요청했는데 참고 정보가 없으면 선택 안내를 반환한다. 금칙어 작업은 명명 제안 대신 실제 금칙어 검색을 수행한다.
- `mdSolution/server/schemas/copilot.py`, `front/src/apis/copilotApi.ts`, `front/src/types/aiChat.ts`: 사전 응답 모드를 추가한다. `front/src/pages/AiChat/AiChat.tsx`, `common/AiChatWidget.tsx`는 사전 검색 결과를 Qwen 추론 결과로 표시하지 않는다. `front/src/components/CopilotPanel.tsx`는 참고 정보 체크박스를 접힌 영역 밖에 표시하고 미선택을 안내한다.
- `mdSolution/server/services/term.py`, `services/forbiddenWord_service.py`: 일반 목록 검색도 밑줄/공백/대소문자 차이를 정규화하고 LIKE 와일드카드를 리터럴로 처리한다. 예: 고객아이디 ↔ 고객_아이디, cust_id ↔ CUST_ID.
- `mdSolution/server/tests/test_word_search.py`, `tests/test_metadata_permissions.py`, `tests/test_copilot.py`, `tests/test_member.py`: 고객아이디 복합어·동의어, 정확 일치 후보의 40개 제한 생존, AI 실패 시 사전 결과 유지, 실제 사전 기반 채팅, 참고 정보 미선택, 응답 래퍼, 금칙어 개발자 소유권/과거 부여 권한 우회 차단을 가상 응답과 메모리 SQLite로 검증한다. 실제 모델·운영 DB는 호출하지 않는다.

## Qwen 기능별 연결 (2026-12-31)

- 호출 흐름: 로그인 사용자 → 기능 화면/플로팅 도우미 → 인증된 `/ai/chat/assist` (기존 채팅은 `/ai/chat/query`) → `services/copilot_service.py` → 사전 관련 질문은 등록 메타데이터 조회, 일반 해설은 `mdSolution/ai/copilot/inference.py` → 공유 JSON 전송부 `mdSolution/ai/word_search/inference.py` → 기존 로컬 터널의 `shared-qwen4`. 업무 데이터 조회나 생성 SQL 실행·저장을 수행하지 않는다. 기존 `main.py`, `App.tsx`, `AppLayout.tsx`, `query_pipeline.py`, DB 설정, lock 파일 변경은 없다.
- `mdSolution/ai/copilot/inference.py`: 채팅, 단어 검토, 용어 조합, 금칙어 대안, 스키마 비교 해설, ERD 설명, SQL 초안, 집계 통계 해석, 보고서 초안의 프롬프트와 JSON 응답 검증. 작업별 지시를 서버에서 고정하며 SQL 작업에만 `sql` 필드를 반환한다. SELECT/WITH 시작 여부와 일부 쓰기 키워드를 검사하지만 정식 SQL 검증기가 아니며 실행 경로는 없다.
- `mdSolution/ai/word_search/inference.py`: 기존 단어 검색용 전송부에 다른 도우미가 재사용하는 `complete_json` 및 제한된 `/models` 조회를 추가했다. 모델 목록 요청 시간 제한은 10초이며 키나 연결 주소를 API 응답에 노출하지 않는다.
- `mdSolution/server/schemas/copilot.py`: 작업 종류, 질문 2~2,000자, 참고 정보 최대 12,000자, 고정된 미실행 응답 계약. 이메일/휴대전화/주민번호 패턴을 사전에 차단한다. 패턴 검사는 모든 개인정보를 탐지하지 못하므로 개인정보의 입력·검색은 금지한다.
- `mdSolution/server/services/copilot_service.py`: AI 모듈 로드와 설정 재사용, 추론 호출, 연결 실패 503/출력 형식 오류 502 처리. 사전 검색과 동일한 환경변수/`server/qwen/.env` 설정을 사용한다.
- `mdSolution/server/routers/aiChat_router.py`: 고정 예시 대신 Qwen을 호출한다. `/assist`는 로그인 필수이고 사전·스키마 관련 작업은 M/D만 허용한다. 일반 채팅·SQL 초안·집계 해석·보고서 초안은 M/D/C가 사용할 수 있다. `/model`은 M/D가 직접 모델 목록 연결을 점검한다. `/health`의 모드는 구현 방식이며 실제 연결 상태 확인은 `/model`에서만 수행한다.
- `mdSolution/server/schemas/ai_chat.py`, `mdSolution/front/src/types/aiChat.ts`: 기존 채팅 응답 형식을 유지하면서 Qwen 모드와 입력 검증을 연결한다. 실제 응답에는 가상 조회 행과 SQL 예시를 넣지 않는다.
- `mdSolution/front/src/apis/copilotApi.ts`: 기능별 공통 인증 API 호출, 50초 시간 제한, 요청 취소 지원. `apis/aiChatApi.ts`, `hooks/useAiChat.ts`는 기존 채팅의 응답 대기와 서버 오류 안내를 처리한다.
- `mdSolution/front/src/components/CopilotPanel.tsx`: 기능별 질문/응답, 진행·오류 표시, 미실행 SQL 보기. 화면 참고 정보는 펼쳐 확인하고 체크한 경우에만 함께 전송한다. 자동 실행/저장/폼 적용은 없다. 각 질문은 독립적이며 결과는 화면 메모리에만 남는다.
- `mdSolution/front/src/pages/AiChat/AiChat.tsx`, `common/AiChatWidget.tsx`: 실제 Qwen 텍스트 답변 표시. 첨부 미리보기는 유지하며 파일 원문이나 내용을 모델로 자동 전송하지 않는다. 첨부가 있어도 질문 텍스트만 모델로 전달한다. 대화 이력은 모델에 전달하지 않는다.
- `mdSolution/front/src/pages/Word/WordDetail.tsx`, `components/WordForm.tsx`: 단어 해설 및 입력 검토. `pages/Term/TermList.tsx`, `pages/Term/TermWrite.tsx`: 현재 용어 목록 또는 선택 단어 조합 검토. `pages/ForbiddenWord/ForbiddenWordList.tsx`: 금칙어 회피 명명 대안. 실제 등록/금칙어 판정/수정은 기존 검증·권한 경로를 유지한다.
- `mdSolution/front/src/pages/Schema/SchemaCompare.tsx`: 현재 페이지 비교 결과를 선택적으로 보내 설명을 요청한다. `pages/Schema/erd.tsx`: 검색 결과 앞 5개 테이블, 테이블당 앞 12개 컬럼의 정의만 선택적으로 전송한다. 모델이 설명한 관계는 근거가 없으면 추정이며 실제 관계 검증이나 스키마 변경을 수행하지 않는다.
- `mdSolution/front/src/pages/Sql/SqlHistory.tsx`: SQL 초안/설명 도우미로 연결했다. 실행·정식 검증·영구 이력 기능은 미구현이다. `pages/Analysis/AnalysisResult.tsx`: 기존 파일 미리보기와 별도로 사용자가 입력한 비식별 집계 통계 해석을 제공한다.
- `mdSolution/front/src/pages/Report/ReportList.tsx`: 통계/관찰을 입력해 보고서 초안을 작성한다. 저장 목록은 미구현이다. `pages/Report/ReportDetail.tsx`: 저장 조회 미구현 상태와 초안 화면 이동을 정확히 안내한다.
- `mdSolution/front/src/pages/Admin/AiModelManager.tsx`: 버튼으로 실제 모델 목록 연결 상태를 확인한다. 모델 교체·학습 버전 관리는 미구현이다.
- `mdSolution/server/tests/test_copilot.py`, `tests/test_ai_mock.py`: 외부 모델이나 실제 DB 접속 없이 기능별 호출 계약, 로그인·등급, 입력 제한, 오류 매핑, JSON 응답 및 미실행 SQL 초안을 검증한다. 기존 mock 테스트 파일은 삭제/이름 변경 없이 실제 Qwen 연결 계약 테스트로 수정했다.

## 표준 단어 AI 검색 (2026-12-31)

- `mdSolution/front/src/components/WordAiSearch.tsx`: 자연어 검색 입력, 진행/오류/빈 결과 표시, 등록 단어와 AI 추천 이유, 상세 화면 링크. 일반 검색 필터와 독립적으로 동작한다. 개인정보 입력 금지 안내를 표시한다.
- `mdSolution/front/src/pages/Word/WordList.tsx`: 기존 목록 상단에 AI 검색 컴포넌트를 연결한다. 기존 등록 및 수정 권한은 유지한다.
- `mdSolution/server/routers/word_router.py`: `POST /dict/words/ai-search`를 제공하며 개발자(D)와 마스터(M)만 허용한다. 동기 엔드포인트로 모델 호출 중 이벤트 루프 차단을 피한다. 기존 `main.py` 변경은 없다.
- `mdSolution/server/schemas/word_search.py`: 검색어 2~200자 제한, 연락처·이메일·긴 식별번호·URL 입력 차단, 추천 결과 응답 정의. 패턴 검사는 모든 개인정보를 탐지하지는 못하므로 개인정보 입력 자체를 금지한다.
- `mdSolution/server/services/word_search.py`: 정규화·동의어와 Qwen 추출 검색어 → 관련도순 등록 단어 후보 최대 40개 → Qwen 추천 및 사전 일치 결과를 결합한다. `TB_WORD`의 ID·논리명·물리명·설명만 후보로 전달하며 업무 레코드는 조회하지 않는다. 모델에 SQL 생성이나 실행을 위임하지 않으며 저장도 하지 않는다. AI 실패 시 사전 검색을 계속하고 대체 검색 안내를 표시한다.
- `mdSolution/ai/word_search/inference.py`: 표준 라이브러리만 사용하는 독립 Qwen 추론 모듈. 기존 테스트와 같은 `shared-qwen4` 및 `/v1/chat/completions` 규약을 사용한다. 검색어 추출과 후보 추천을 각각 호출하며 응답 형식을 검증한다. 호출당 시간 제한 40초, 응답 크기 제한 128KB. 로컬 IPv4 터널만 허용하고 프록시와 리다이렉트를 사용하지 않는다.
- 연결 설정: 서버 프로세스의 `QWEN_BASE_URL`, `QWEN_API_KEY` 환경변수를 우선 사용하고, 없으면 기존 `mdSolution/server/qwen/.env`의 같은 항목을 사용한다. URL은 `http://127.0.0.1:<1024~65535 포트>/v1` 형식이며 키는 기존 테스트와 동일한 43자 규칙이다. 비밀값은 Git에 추가하지 않는다. 기존 WireGuard/SSH 터널과 모델이 실행되어 있어야 실제 검색이 가능하다.
- 검색 범위 한계: AI가 추출한 최대 8개 검색어가 이름/설명에 포함된 후보를 조회한다. 동의어 추출 누락이나 후보 40개 제한으로 결과가 누락될 수 있다. 40개를 초과하면 화면에 범위 제한을 알리고 재검색을 유도한다. 결과 없음은 전체 사전에 단어가 없다는 보장이 아니다. AI 추천 이유는 참고용이며 기존 사전 정의와 함께 확인한다.
- `mdSolution/server/tests/test_word_search.py`: 실제 DB/모델 접속 없이 SQLite 메모리 DB와 모델 대역으로 후보 검색, 허구 ID/중복 배제, 후보 제한, 오류 응답, 인증/등급 및 입력 검증, 추론 응답 검증을 확인한다.

## Qwen4 연결 확인 (2026-12-30)

- `mdSolution/server/qwen/test_qwen4.py`: 공용 Qwen4 API의 모델 목록과 채팅 응답을 확인하는 독립 실행 스크립트다. 프로젝트 백엔드의 AI 채팅 호출 흐름에는 연결되지 않았다.
- `mdSolution/server/qwen/.env`: 테스트 스크립트가 같은 폴더에서 읽는 로컬 전용 설정 파일이다. `QWEN_BASE_URL`과 `QWEN_API_KEY`를 담으며 Git에서 제외한다. 백엔드의 `mdSolution/server/.env`와 별도로 읽힌다.

## 스키마 비교 사유 및 추천 후보 (2026-12-30)

- `mdSolution/server/services/schema_comparison.py`: 컬럼 설명 없음, 해당 표준 용어 없음, 컬럼명·타입·길이 불일치 사유를 코드와 메시지로 생성한다. 복수 불일치를 모두 반환하며 설명이 없으면 표준 용어 부재로 단정하지 않는다. 추천 후보에 물리명 완전 일치 또는 대소문자·앞뒤 공백 정규화 일치 근거를 붙인다.
- `mdSolution/server/services/schemaInfo_service.py`: 기존 `/schemaInfo/list` 항목에 `comparison_reasons`, `recommended_terms`를 추가한다. 설명과 용어명의 기존 정확 일치 기준 및 A/B/C 상태·검색·페이징을 유지한다. 설명 없음도 C로 분류하되 사유로 구별하며, 물리명 후보가 있어도 자동으로 상태나 비교 기준을 변경하지 않는다. 현재 페이지의 B/C 컬럼에 대해 표준 용어 후보를 500개 이름 단위로 일괄 조회하고 완전 일치 후보를 먼저 반환한다. 목록과 전체 집계는 동일한 판정 SQL을 사용한다. DATE·TIMESTAMP·CLOB은 표준 길이가 NULL이면 길이 비교를 생략한다.
- `mdSolution/front/src/types/schema.ts`, `apis/schemaCompareApi.ts`: 비교 사유 및 추천 후보의 타입과 응답 연결을 추가한다. `pages/Schema/SchemaCompare.tsx`는 결과 아래에 복수 사유와 펼칠 수 있는 추천 목록(용어명·물리명·타입·길이·추천 근거)을 표시한다. 후보가 없을 때도 안내하며 후보 적용이나 사전 변경 기능은 없다.
- `mdSolution/server/tests/test_schema_comparison.py`: 실제 Oracle 연결 없이 순수 함수, 모의 목록 응답, 메모리 SQLite로 누락 사유 구분·복수 불일치·길이 없는 도메인·집계 일관성·후보 조회·후보 정렬·페이징 유지를 검증한다.
- 비교 한계: 타입 별칭은 자동 통합하지 않는다. 현재 수집된 `DATA_LENGTH`와 표준 `DATA_SIZE`를 비교하므로 숫자 정밀도·소수 자릿수 및 문자 BYTE/CHAR 의미 차이는 판단하지 않는다. 물리명 일치는 의미 일치를 보장하지 않으며 복수 후보는 사용자가 검토한다. DB 구조·공통 파일·실제 DB 데이터는 변경하지 않는다.

## 표준 단어 등록 권한 변경 (2026-12-28)

- 표준 단어 등록은 M만 허용하며 D·C는 차단한다. 아래 과거 설명 중 개발자의 표준 단어 등록 허용 정책은 이 항목으로 대체한다. 조회와 기존 소유권에 따른 수정·삭제 정책은 유지한다.
- `mdSolution/server/routers/word_router.py`: 등록 POST에 `require_master`를 적용해 D·C 요청은 등록 서비스 호출 전에 403으로 차단한다.
- `mdSolution/front/src/pages/Word/WordList.tsx`: 권한 확인을 마친 M에게만 등록 버튼을 표시한다. `pages/Word/WordWrite.tsx`는 M만 등록 폼을 마운트하며 직접 URL 접근과 권한 재확인 중에도 폼을 차단한다. 공통 라우팅 파일은 수정하지 않는다.
- `mdSolution/server/tests/test_metadata_permissions.py`: D·C의 등록 차단 및 조회 유지, 서비스 미호출·데이터 미생성, M의 등록과 소유권 기록을 메모리 SQLite로 검증한다. 과거 개발자 소유 자료는 테스트 준비 단계에서 생성해 기존 수정·삭제 정책을 계속 검증한다. `tests/test_member.py`의 공통 라우터 권한 기대값도 반영한다.

## 상세 권한 설정 기능 폐기 (2026-12-28)

- 회원 관리의 사전별 상세 권한 부여·회수 기능을 폐기했다. 아래 과거 기록 중 상세 권한 설정·부여·적용에 관한 설명은 이 항목으로 대체한다. 기본 M·D·C 등급 변경과 기존 세션 폐기는 유지한다.
- `mdSolution/front/src/pages/Admin/MemberManager.tsx`: 상세 권한 설정 버튼·열·패널 연결을 제거한다. `apis/memberApi.ts`는 관련 타입과 조회·저장 함수를 제거한다. `pages/Admin/MetadataPermissionPanel.tsx`는 기존 파일 경로를 보존하되 아무 UI나 API 호출도 제공하지 않는다.
- `mdSolution/server/routers/member_router.py`: `GET/PUT /admin/users/{id}/metadata-permissions` 라우트를 제거한다. 해당 URL은 404를 반환하며 OpenAPI에도 노출되지 않는다.
- `mdSolution/server/services/metadata_permissions.py`: 기존 DB에 저장된 상세 권한을 더 이상 읽거나 적용하지 않는다. M은 전체 관리, D는 단어·금지어 등록 및 본인 자료 변경만 허용한다. 표준 용어 등록은 M 전용이다. `services/metadata_grants.py`는 폐기된 권한 부여·조회 로직을 제거하고 테이블 부재 판별 및 기존 권한 기록 정리만 유지한다.
- `repository/models/metadata_grant.py`, `schemas/metadata_permission.py`, 관련 SQL·마이그레이션 파일은 호환성과 이력 보존을 위해 유지한다. 상세 권한 테이블을 신규로 생성할 필요는 없으며 실제 DB의 기존 테이블·자료를 삭제하지 않는다. 사전 등록·본인 자료 변경에는 기존 소유권 테이블이 계속 필요하다.
- `mdSolution/server/tests/test_metadata_permissions.py`: 폐기된 API의 404 및 OpenAPI 제외, 기존 부여 기록이 있어도 타인 자료 변경 차단, 본인·마스터 권한 유지, 등급 변경 시 기존 기록 정리를 메모리 SQLite로 검증한다.
- `mdSolution/server/tests/test_member.py`: 공통 라우터 회귀 테스트에서도 개발자의 표준 용어 등록이 403으로 차단되는 정책을 반영한다.

## 표준 용어 등록 권한 변경 (2026-12-28)

- 표준 용어는 M만 등록할 수 있고 D는 조회만 가능하다. C의 등록 권한도 차단하며 기존 메뉴·페이지 접근 제한은 유지한다. 아래 2026-12-24 사전 정책 중 표준 용어 등록에 관한 설명은 이 정책으로 대체한다. 표준 단어·금지어 정책은 기존과 같다.
- `mdSolution/server/routers/term_router.py`: 등록 POST에 `require_master`를 적용한다. 기존 개발자 권한 부여 여부와 관계없이 D·C는 403으로 차단한다. 표준 용어 수정·삭제 API는 아직 미구현이다.
- `mdSolution/front/src/pages/Term/TermList.tsx`: 권한 확인이 끝난 M에게만 등록 버튼을 표시한다.
- `mdSolution/front/src/pages/Term/TermWrite.tsx`: 페이지 안에서 M 권한을 확인한 뒤 등록 폼을 마운트한다. D·C의 직접 URL 접근은 입력 폼과 초기 단어 조회를 차단하며 권한 재확인 중에도 폼을 숨긴다. 공통 `App.tsx` 변경은 없다.
- `mdSolution/server/tests/test_metadata_permissions.py`: M의 등록·소유권 기록, 기존 용어 권한이 부여된 D 및 C의 등록 차단, 서비스 미호출과 데이터 미생성, 조회 유지 여부를 메모리 SQLite로 검증한다.

## 사전 소유권 권한 변경 (2026-12-24)

- 목표 정책: M은 전체 관리, D는 사전 등록 및 본인 자료 수정·삭제, C는 사전·스키마 비교·ERD 조회·검색만 허용한다. 게시판 소유권과 공지사항의 기존 정책(모두 조회, M만 작성·변경)은 유지한다.
- **공통 파일 변경 제외:** 사용자 지시에 따라 공통 `main.py`, `App.tsx`, `AppLayout.tsx`는 수정하지 않았다. 현재 실제 앱의 C 조회 차단은 유지된다. `docs/metadata_access_integration.patch`는 일반 사용자 조회 개방을 제안했던 미적용 참고 패치이며, 사용자가 공통 파일 수정을 거절했으므로 적용하지 않는다. 아래 기존 접근 정책은 이 패치 적용 전의 상태다.
- `mdSolution/server/repository/models/metadata_owner.py`: 별도 `SOLDESK_AI.TB_METADATA_OWNER`에 자료 유형(word/term/forbidden)·자료 ID·등록자 회원 ID를 저장한다. 기존 사전 테이블의 컬럼은 바꾸지 않는다.
- `mdSolution/server/services/metadata_permissions.py`: 서버에서 결정한 등록자 저장, 일괄 소유권 조회, `can_edit` 응답 속성 지정 및 수정·삭제 권한 검사를 제공한다. M과 해당 사전의 변경 권한을 부여받은 D는 다른 사람의 자료 및 소유자가 없는 기존 공용 자료도 변경할 수 있다. 소유권·부여 권한 테이블이 미생성인 경우 조회는 읽기 전용으로 유지하며, 소유권을 확인할 수 없는 변경·신규 등록에는 503 안내를 반환한다. 연결 장애 등 다른 DB 오류는 숨기지 않는다.
- `services/word.py`, `services/forbiddenWord_service.py`, `services/term.py`: 자료 생성과 소유권 저장을 같은 트랜잭션으로 처리한다. 단어 수정·삭제와 금지어 수정은 변경 전 소유권을 검사한다. 단어 삭제 시 소유권도 삭제한다. 표준 용어 수정·삭제 API는 기존과 같이 미구현이며 등록자의 소유권만 기록한다.
- `routers/word_router.py`, `routers/forbiddenWord_router.py`, `routers/term_router.py`: 변경 API에 M·D 검사를 추가하고 로그인 회원을 서비스에 전달한다. 단어·금지어 목록 및 상세 응답은 `schemas/word.py`, `schemas/forbiddenWord.py`의 `can_edit`을 포함한다. 금지어 등록은 실제 메시지 응답에 맞게 응답 모델을 수정했다.
- `routers/schemaInfo_router.py`: 스키마 수집은 M·D만 가능하다. 새 컬럼은 추가하고 기존 컬럼은 DB 메타데이터와 다를 때 갱신한다. 변경 없는 컬럼은 건너뛰며 다른 자료는 수정하지 않는다. 스키마와 ERD에는 개별 수정·삭제 API가 없다.
- 프론트 `pages/ForbiddenWord/ForbiddenWordList.tsx`, `pages/Word/WordList.tsx`, `pages/Term/TermList.tsx`, `pages/Schema/SchemaCompare.tsx`: 일반 사용자에게 등록·수집 버튼을 표시하지 않는다. 금지어 수정 링크 및 `pages/Word/WordDetail.tsx`의 수정·삭제 버튼은 서버의 `can_edit`에 따른다. `ForbiddenWordEdit.tsx`, `WordEdit.tsx`는 소유권이 없는 자료의 입력 폼을 차단한다. `types/word.ts`, `types/forbiddenWord.ts`는 응답 권한 필드를 포함한다.
- `mdSolution/server/tests/test_metadata_permissions.py`: 별도 FastAPI 앱과 메모리 SQLite로 일반 사용자 변경 차단, 본인/다른 개발자/관리자 소유권, 기존 공용 자료, 소유자 위조 방지 및 소유권 저장 실패 시 롤백을 검증한다. 권한 테이블 미생성 시 목록 유지, 관리자 전용 권한 부여·회수, 사전별 권한 범위, 회수 후 즉시 차단, 강등 후 재승격 시 권한 복원 방지도 검증한다. 기존 공통 연결은 `tests/test_member.py`에서 회귀 검증한다.
- `mdSolution/server/repository/models/metadata_grant.py`: `TB_METADATA_GRANT`에 개발자·사전 유형별 전체 변경 권한, 부여한 관리자와 부여 시각을 저장한다. 소유권 자체를 이전하거나 회원 역할을 승격하지 않는다.
- `mdSolution/server/schemas/metadata_permission.py`, `services/metadata_grants.py`: 허용 사전 유형을 검증하고, 관리자에게만 부여·회수를 허용한다. 개발자만 대상이 될 수 있으며 매 변경 요청에서 최신 권한을 조회한다. `services/member.py`는 회원 역할이 바뀔 때 부여된 사전 권한을 같은 트랜잭션으로 제거한다.
- `mdSolution/server/routers/member_router.py`: 기존 관리자 라우터 안에 `GET/PUT /admin/users/{id}/metadata-permissions`를 추가한다. DB 준비 전 조회 응답은 `available=false`와 안내 문구를 제공하고 저장은 503으로 차단한다. 기존 라우터를 확장하므로 `main.py` 변경은 없다.
- 프론트 `pages/Admin/MemberManager.tsx`, `pages/Admin/MetadataPermissionPanel.tsx`: 관리자 회원 관리의 개발자 행에서 **다른 사람 자료 변경 → 권한 설정**으로 금지어 전체 수정 및 표준 단어 전체 수정·삭제 권한을 부여·회수한다. `apis/memberApi.ts`가 권한 조회·저장 API와 타입을 제공한다. 표준 용어는 현재 수정·삭제 API가 없으므로 화면의 부여 대상에서 제외하고 이를 안내한다.
- 프론트 `hooks/useForbiddenWords.ts`, `pages/ForbiddenWord/ForbiddenWordList.tsx`: 조회 실패를 빈 검색 결과로 표시하지 않고 오류를 화면에 안내한다.
- **배포 전 DB 준비:** `mdSolution/server/sql/create_metadata_owner.sql` 실행 후 `sql/create_metadata_grant.sql`을 한 번씩 적용해야 한다. 이미 만들어진 테이블의 스크립트는 재실행하지 않는다. 같은 두 테이블의 추적 마이그레이션은 `alembic/versions/20261224_metadata_owner.py` → `20261224_metadata_grant.py` 순서다. SQL과 Alembic 중 팀에서 정한 한 가지 방식만 사용해야 한다. 현재 `alembic/env.py`는 과거 모델 import 및 테이블 필터를 사용하므로, 운영 적용 시 팀의 DB 마이그레이션 절차와 기존 revision 상태를 먼저 확인해야 한다. 실제 DB에는 실행하지 않았으며 자동 마이그레이션이나 기존 자료의 소유권 추정도 하지 않는다. 테이블 생성 전에도 목록 조회는 유지되지만 신규 등록 및 권한 부여·저장 기능은 DB 준비 안내와 함께 차단된다.

## 회원 등급별 접근 정책

TB_USER.AUTH의 M은 마스터, D는 개발자, C는 일반 사용자다.

| 기능 | 허용 등급 |
|---|---|
| 내 정보, AI 채팅·SQL 이력·분석·보고서, 공지 조회, 자유게시판 | M, D, C |
| 금지어·표준 단어·표준 용어 관리, 스키마 정보, ERD, AI 모델 관리 화면 | M, D |
| 회원 관리와 등급 변경, 공지 등록·수정·삭제 | M |

- mdSolution/front/src 기준으로 common/SessionProvider.tsx가 회원 정보를 관리하고 hooks/useSession.ts의 getMenuAccess가 common/AppLayout.tsx와 common/Home.tsx의 메뉴 표시를 결정한다. App.tsx와 common/RequireRole.tsx가 직접 URL 접근을 제한한다.
- pages/Admin/MemberManager.tsx는 apis/memberApi.ts를 통해 회원을 조회하고 C와 D 사이의 등급을 변경한다.
- pages/ForbiddenWord/ForbiddenWordList.tsx, pages/Word/WordList.tsx와 WordDetail.tsx, pages/Term/TermList.tsx와 TermWrite.tsx는 개발자 메뉴 안에서 등록·수정 경로를 제공한다. components/WordForm.tsx와 pages/Schema/SchemaCompare.tsx는 입력 검증과 중복 수집 방지를 유지한다.
- pages/ForbiddenWord/ForbiddenWordWrite.tsx와 ForbiddenWordEdit.tsx는 저장 성공 시 목록으로 이동한다. 실패 시 components/ForbiddenWordForm.tsx가 오류를 안내하고 입력 화면을 유지한다.
- mdSolution/server 기준으로 core/security.py는 repository/models/member.py의 회원과 세션 정보 및 schemas/member.py의 등급 정의를 사용한다. routers/member_router.py에서 마스터만 회원 등급을 변경하며 services/member.py는 변경 대상의 최신 정보를 확인하고 등급 변경 시 기존 세션을 만료시킨다.
- main.py는 routers/forbiddenWord_router.py, word_router.py, term_router.py, schemaInfo_router.py의 조회와 변경 요청에 require_developer를 적용한다. 자유게시판 수정·삭제는 기존 소유권 검사도 적용한다.
- tests/test_member.py의 RoleAccessTests는 인증 정보와 DB 의존성, 삭제·수집 함수를 대체해 등급별 API 접근을 검증한다.

## 회원가입 및 내정보 입력 흐름

- `mdSolution/front/src/pages/Auth/ProfilePage.css`: 내정보 카드, 연락처와 변경 버튼 정렬, 권한 배지, 모바일 배치 및 입력 포커스 스타일을 관리한다. 조회 상태의 기존 전화번호에도 `formatPhone`을 적용한다.
- 비밀번호 표시 버튼은 `PasswordInput.tsx`의 입력칸 내부 눈 아이콘으로 제공하며 접근 가능한 버튼 이름과 표시 상태를 유지한다.
- 비밀번호 입력의 상단 여백은 래퍼에서 관리하며 눈 아이콘의 호버 영역을 입력칸 안쪽 중앙에 정렬한다.

- `mdSolution/front/src/components/PasswordInput.tsx`: 기본적으로 가려진 비밀번호 입력과 보기·숨기기 버튼을 제공한다. 로그인, 회원가입, 내정보 확인 및 비밀번호 변경에서 사용한다.
- `mdSolution/front/src/utils/formatPhone.ts`: 전화번호 숫자를 최대 11자리로 제한하고 입력 중 `3-4-4` 형식의 하이픈을 붙인다.
- `mdSolution/front/src/pages/Auth/MemberForm.tsx`: 회원가입 아이디 중복확인과 전화번호 자동 서식, 비밀번호 표시 전환을 제공한다. 아이디를 수정하면 중복확인을 다시 받아야 한다.
- `mdSolution/front/src/apis/memberApi.ts`: `GET /auth/check-id` 호출 및 일반 사용자 권한 표시를 제공한다.
- `mdSolution/server/routers/member_router.py`: 공개 아이디 중복확인 API를 제공한다. 최종 회원가입의 서버 중복검사는 별도로 유지된다.
- `mdSolution/front/src/pages/Auth/ProfilePage.tsx`: 진입할 때 기존 `/auth/me/verify-password` API로 비밀번호를 확인한 뒤 내용을 표시한다. 확인 상태는 페이지 메모리에만 유지한다. 이는 화면 진입 확인이며, 연락처 API에 별도 재인증 토큰을 추가하지 않는다. 전화번호·이메일은 변경 버튼을 눌러 편집하고 저장·취소 후 조회 상태로 돌아간다. 계정 정보는 '권한'으로 표시한다.
- 신규 회원은 기존 `services/member.py`의 `auth="C"`로 가입하며 마스터 관리자만 일반 사용자·개발자 권한을 변경할 수 있다.
- `mdSolution/server/tests/test_member.py`: 메모리 SQLite로 중복확인, 잘못된 아이디, 확인 후 중복 가입 방지 및 기존 회원 기능을 검증한다. 실제 Oracle에는 접속하지 않는다.

메타데이터 표준 사전, 스키마 관리, 회원 관리, 게시판 및 AI SQL Copilot 프로젝트.

## 1. 전체 저장소 구조

```text
ai_compilot/
├── .github/                    # PR 템플릿
├── data/
│   ├── raw/                    # 원천 데이터
│   ├── processed/              # 전처리 데이터
│   ├── training/               # AI 모델별 학습 데이터
│   ├── evaluation/             # 모델 평가 데이터
│   └── uploads/                # 비공개 임시 업로드 저장소 (실행 시 생성, Git 제외)
├── docs/                       # 프로젝트 설계 및 개발 문서
├── mdSolution/
│   ├── front/                  # React + TypeScript 프론트엔드
│   ├── server/                 # FastAPI + Oracle 백엔드
│   └── ai/                     # AI 모델 학습 및 추론
├── .gitignore                  # Git 추적 제외 설정
├── AGENTS.md                   # 공통 개발 규칙
└── README.md                   # 프로젝트 소개 및 실행 방법
```

## 2. 프론트엔드 구조

```text
mdSolution/front/
├── public/                     # 이미지 및 정적 리소스
├── src/
│   ├── apis/                   # 백엔드 API 호출
│   │   ├── axiosInstance.ts    # 공통 HTTP 요청 및 인증 토큰
│   │   ├── memberApi.ts        # 회원가입, 로그인, 회원 관리
│   │   ├── noticeApi.ts        # 공지사항
│   │   ├── freeBoardApi.ts     # 자유게시판
│   │   ├── forbiddenWordApi.ts # 금칙어 관리
│   │   ├── wordApi.ts          # 표준 단어 관리
│   │   ├── termApi.ts          # 표준 용어 관리
│   │   ├── commonCodeApi.ts    # 공통코드 조회
│   │   ├── schemaCompareApi.ts # 스키마 조회 및 비교
│   │   ├── aiChatApi.ts        # AI 질문 요청
│   │   └── fileApi.ts          # 공통 인증 클라이언트의 업로드·파일 조회·삭제
│   ├── common/                 # 공통 화면 및 기능
│   │   ├── AppLayout.tsx       # 세션 권한별 헤더 메뉴와 계정 링크
│   │   ├── Home.tsx            # 메인페이지와 권한별 바로가기
│   │   ├── HomeBackground.tsx  # 메인페이지 배경
│   │   ├── SessionProvider.tsx # 회원 세션, 재확인 및 세션별 플로팅 첨부 상태 호스트
│   │   ├── RequireRole.tsx     # 회원별 접근 권한
│   │   ├── AiChatWidget.tsx    # 플로팅 채팅, 공통 파일 첨부, 질문과 파일 ID 연결
│   │   ├── AiChatWidget.css    # 플로팅 채팅 스타일
│   │   └── buttonStyles.ts     # 공통 버튼 스타일
│   ├── components/             # 재사용 UI 컴포넌트
│   │   ├── Pagination.tsx      # 페이지네이션
│   │   ├── WordForm.tsx        # 표준 단어 입력 폼
│   │   ├── ForbiddenWordForm.tsx # 금칙어 입력 폼
│   │   ├── ai/                 # AI 채팅 컴포넌트 (예정)
│   │   ├── sql/                # SQL 출력 및 검증 UI
│   │   ├── chart/              # 데이터 표 및 차트 UI
│   │   └── upload/
│   │       ├── FileUploader.tsx    # 파일 선택·드롭과 전송 진행률
│   │       ├── AttachmentList.tsx  # 첨부 정보·오류·개별 삭제 및 질문의 첨부 표시
│   │       └── FilePreview.tsx     # 시트 선택, 표·텍스트·이미지 미리보기와 컬럼 타입을 포함한 기초 통계
│   ├── hooks/                  # 사용자 동작 및 상태 관리
│   │   ├── useSession.ts       # 세션 조회 및 헤더·홈 공통 메뉴 권한 계산
│   │   ├── useAiChat.ts        # AI 채팅 Mock 요청 상태
│   │   └── useFileUpload.ts    # 공통 업로드 및 내 파일 목록 상태
│   ├── pages/                  # 기능별 페이지
│   │   ├── Auth/               # 로그인 및 회원가입
│   │   │   └── MemberForm.tsx   # 회원 입력 화면
│   │   ├── Admin/              # 관리자 화면
│   │   │   ├── MemberManager.tsx  # 회원 관리
│   │   │   └── AiModelManager.tsx # AI 모델 관리 (예정)
│   │   ├── Notice/             # 공지사항
│   │   ├── FreeBoard/          # 자유게시판
│   │   ├── ForbiddenWord/      # 금칙어 사전
│   │   ├── Word/               # 표준 단어
│   │   ├── Term/               # 표준 용어
│   │   ├── Schema/             # 스키마 비교 및 ERD
│   │   │   ├── SchemaCompare.tsx # 스키마 비교
│   │   │   └── erd.tsx         # ERD 화면
│   │   ├── AiChat/             # 파일과 자연어 질문 연결, 첨부 없는 질문의 Mock 응답
│   │   ├── Sql/                # SQL 조회 기록 (예정)
│   │   ├── Analysis/           # 내 파일 목록, 데이터 미리보기와 기초 통계
│   │   └── Report/             # 분석 보고서 (예정)
│   ├── types/                  # 데이터 타입 정의
│   │   └── file.ts             # 파일·통계·첨부 질문 타입
│   ├── utils/                  # 날짜 및 오류 메시지 처리
│   ├── App.tsx                 # 페이지 라우팅
│   ├── App.css                 # 애플리케이션 스타일
│   ├── index.css               # 전역 스타일
│   └── main.tsx                # 프론트엔드 진입점
├── index.html
├── package.json                # 패키지 및 실행 명령어
├── package-lock.json           # 패키지 버전 관리
├── vite.config.ts              # Vite 설정
├── tsconfig*.json              # TypeScript 설정
└── eslint.config.js            # 코드 검사 설정
```

### 메뉴 표시와 접근 권한

- 비회원은 메인페이지와 로그인·회원가입을 사용할 수 있습니다.
- 로그인한 M·D·C는 공지사항·자유게시판·AI 분석과 내 정보·로그아웃을 사용할 수 있습니다.
- M·D는 금지어 사전·표준 단어·표준 용어·스키마 비교·ERD와 AI 모델 관리를 볼 수 있습니다. 회원 관리는 M만 볼 수 있습니다.
- 헤더와 홈은 같은 세션 권한을 사용합니다. 초기 세션 확인 및 브라우저 포커스 복귀로 권한을 다시 확인하는 동안 회원용 메뉴와 바로가기를 숨깁니다. 페이지와 API의 접근 검사는 `RequireRole.tsx`와 `core/security.py`에서 처리합니다.

## 3. 백엔드 구조

```text
mdSolution/server/
├── alembic/                    # DB 마이그레이션
├── clients/
│   ├── inference_client.py     # AI 추론 서버 연동 (예정)
│   └── vector_client.py        # 벡터 검색 연동 (예정)
├── core/
│   ├── config.py               # 환경변수 설정
│   ├── security.py             # 인증 및 권한 검증
│   ├── lifespan.py             # 서버 시작 및 종료 관리
│   └── ai_config.py            # AI 서버 연결 설정
├── exceptions/                 # 기능별 예외 처리
├── pipelines/
│   └── query_pipeline.py       # AI 질문 처리 흐름 (Mock)
├── repository/
│   ├── database.py             # Oracle DB 연결 및 세션
│   ├── readonly_database.py    # AI SQL 읽기 전용 연결 (예정)
│   └── models/                 # DB 테이블 ORM 모델
│       ├── member.py           # 회원, 세션, 게시글 소유권
│       ├── notice.py           # 공지사항
│       ├── free_board.py       # 자유게시판
│       ├── forbiddenWord_model.py # 금칙어
│       ├── word.py             # 표준 단어
│       ├── term.py             # 표준 용어
│       ├── common_code.py      # 공통코드
│       ├── schema_model.py     # 스키마 정보
│       ├── schema_history.py   # 스키마 변경 이력 (예정)
│       ├── business_rule.py    # 업무 규칙 (예정)
│       ├── conversation.py     # AI 대화 (예정)
│       ├── message.py          # AI 메시지 (예정)
│       ├── ai_feedback.py      # AI 피드백 (예정)
│       ├── ai_model.py         # AI 모델 정보 (예정)
│       ├── query_log.py        # SQL 실행 기록 (예정)
│       ├── sql_validation.py   # SQL 검증 결과 (예정)
│       ├── analysis_result.py  # 분석 결과 (예정)
│       └── report.py           # 분석 보고서 (예정)
├── routers/                    # API 요청 진입점
│   ├── member_router.py        # 회원 및 권한 관리
│   ├── notice_router.py        # 공지사항
│   ├── free_board_router.py    # 자유게시판
│   ├── forbiddenWord_router.py # 금칙어
│   ├── word_router.py          # 표준 단어
│   ├── term_router.py          # 표준 용어
│   ├── commonCode_router.py    # 공통코드
│   ├── schemaInfo_router.py    # 스키마 및 ERD
│   ├── aiChat_router.py        # AI 채팅 (Mock)
│   ├── retrieval_router.py     # AI 검색 (예정)
│   ├── sql_router.py           # SQL 생성·검증·실행 (예정)
│   ├── analysis_router.py      # 데이터 분석 (예정)
│   ├── report_router.py        # 보고서 생성 (예정)
│   └── file_router.py          # Bearer 인증, multipart 제한, 파일 API 및 만료 정리
├── schemas/                    # Pydantic 요청·응답 형식
│   └── file.py                 # 파일 메타데이터, 미리보기 및 통계 응답
├── services/                   # 기능별 업무 로직
│   ├── member.py               # 회원 및 인증 처리
│   ├── notice.py               # 공지사항 처리
│   ├── free_board.py           # 자유게시판 처리
│   ├── forbiddenWord_service.py # 금칙어 처리
│   ├── word.py                 # 표준 단어 처리
│   ├── term.py                 # 표준 용어 처리
│   ├── commonCode.py           # 공통코드 처리
│   ├── schemaInfo_service.py   # 스키마 수집 및 비교
│   ├── conversation_service.py # 대화 문맥 관리 (예정)
│   ├── intent_service.py       # 자연어 질문 분석 (예정)
│   ├── metadata_service.py     # 메타데이터 연동 (예정)
│   ├── embedding_service.py    # 임베딩 생성 (예정)
│   ├── retrieval_service.py    # RAG 검색 (예정)
│   ├── rerank_service.py       # 검색 결과 재순위화 (예정)
│   ├── sql_generator.py        # SQL 생성 (예정)
│   ├── sql_validator.py        # SQL 검증 (예정)
│   ├── sql_repair_service.py   # SQL 오류 수정 (예정)
│   ├── sql_executor.py         # SQL 실행 (예정)
│   ├── analysis_service.py     # 데이터 분석 (예정)
│   ├── chart_service.py        # 차트 생성 설정 (예정)
│   ├── report_service.py       # 보고서 생성 (예정)
│   ├── file_service.py         # 원본·메타데이터 보관, 파일 소유권, 분석 데이터 접근
│   └── file_parser.py          # 제한된 워커에서 형식 검증·텍스트 추출·Pandas 통계
├── tests/
│   ├── test_member.py          # 회원 기능 테스트
│   ├── test_ai_mock.py         # AI Mock 테스트
│   └── test_file.py            # 업로드·파싱·권한·삭제·만료·OpenAPI 테스트
├── .env.example                # 환경변수 예시
├── .python-version             # Python 버전
├── alembic.ini                 # 마이그레이션 설정
├── main.py                     # FastAPI 서버 진입점과 파일 라우터 등록
├── pyproject.toml              # Python 의존성 (파일 파서 및 워커 자원 감시 포함)
└── uv.lock                     # 백엔드 패키지 잠금
```

## 4. AI 구조

```text
mdSolution/ai/
├── embedding/                  # 메타데이터 임베딩 (예정)
├── intent/                     # 자연어 질문 의도 분석 (예정)
├── reranker/                   # 검색 결과 재순위화 (예정)
├── text_to_sql/                # 자연어 SQL 생성 (예정)
├── sql_repair/                 # SQL 오류 수정 (예정)
├── analysis_report/            # 데이터 분석 및 보고서 (예정)
├── common/
│   ├── interfaces.py           # 공통 모델 추론 인터페이스
│   └── model_loader.py         # AI 모델 로딩 위치
├── serving/
│   ├── main.py                 # 독립 AI 추론 API 서버 (틀)
│   └── registry.py             # AI 모델 후보 목록
├── checkpoints/                # 학습된 가중치 저장
├── pyproject.toml              # AI 환경 의존성
└── README.md                   # AI 학습 및 실행 안내
```

### 모델별 공통 내부 구조 (구현 예정)

```text
각 AI 기능 폴더/
├── __init__.py                 # Python 패키지 정의
├── preprocess.py               # 학습 데이터 전처리
├── train.py                    # AI 모델 학습
├── evaluate.py                 # 모델 성능 평가
└── inference.py                # 학습된 모델 추론
```

## 5. 데이터 구조

```text
data/
├── raw/                        # 원천 데이터
├── processed/                  # 가공된 데이터
├── training/
│   ├── embedding/
│   ├── intent/
│   ├── reranker/
│   ├── text_to_sql/
│   ├── sql_repair/
│   └── analysis_report/
├── evaluation/                 # 모델 성능 평가 데이터
└── uploads/                    # 서버에서 생성하는 회원별 임시 저장소 (.gitignore)
```

### 파일 처리 흐름

1. AI 채팅, 플로팅 AI 도우미, 데이터 분석 화면이 `FileUploader`와 `useFileUpload`를 공유합니다. `fileApi.ts`는 기존 Axios 인스턴스로 Bearer 토큰을 붙입니다.
2. `file_router.py`가 인증된 M·D·C 회원의 ID를 세션에서 얻고, multipart 파일 개수·크기·전송 시간을 검사합니다. Swagger에서 해당 API와 Bearer 인증을 확인할 수 있습니다.
3. `FileService`가 사용자 파일명을 메타데이터에만 기록하고, 회원별 UUID 디렉터리에 원본과 처리 결과를 저장합니다. 워커는 파일 형식을 검사하고 표, 텍스트, 이미지 유형별로 처리합니다. 요청의 모든 파일이 파싱되면 목록에 등록합니다. 별도 DB 테이블 없이 디스크 메타데이터를 사용합니다.
4. 미리보기, 기초 통계, 이미지, 삭제는 로그인 회원 경로의 유효한 ID로 접근합니다. 기본 보관 기간은 24시간이며, 만료된 파일과 작업 중 남은 임시 파일을 주기적으로 정리합니다. `UPLOAD_DIR` 및 `UPLOAD_TTL_HOURS`로 설정합니다.
5. 두 채팅 화면은 `FileQuestion`의 질문과 `attachment_ids`를 화면 메모리에 연결합니다. 향후 `analysis_service.py`, `chart_service.py`, `report_service.py`에서 `FileService.analysis_context`를 호출하면 소유권이 검증된 컬럼의 통계와 선택한 수의 미리보기 행을 받을 수 있습니다. 전체 표의 요약 수치는 원래 범위를 유지합니다.

플로팅 도우미의 표시 여부는 기존 `AppLayout.tsx`에서 결정합니다. 표시 권한을 확인하는 동안 도우미는 숨겨지고, 파일 입력과 업로드 상태는 `SessionProvider.tsx`의 회원별 호스트에 유지됩니다. 로그아웃하거나 회원이 바뀌면 해당 상태를 폐기합니다.

## 6. 문서 구조

```text
docs/
├── project_structure.md        # 프로젝트 구조 및 코드 역할
├── project_plan.md             # 프로젝트 목적 및 기능
├── role_assignment.md          # 팀원 역할 및 AI 모델
├── api_spec.md                 # API 명세
├── ai_interfaces.md            # AI 모델 입출력 규격
└── database_plan.md            # 데이터베이스 설계
```

## 7. 개발 규칙

- 기존 폴더 및 파일을 임의로 삭제하거나 이동하지 않는다.
- 신규 기능은 기존 구조에 맞추어 추가한다.
- 환경변수, 모델 가중치, 민감 데이터는 GitHub에 업로드하지 않는다.
- 기능 추가 및 구조 변경 시 관련 문서를 갱신한다.

## 내정보 변경 기능

- `mdSolution/front/src/pages/Auth/ProfilePage.tsx`: 내정보, 전화번호, 이메일 인증, 비밀번호 변경 화면.
- `mdSolution/server/services/email_verification.py`: SMTP 발송과 인증번호 검증.
- `mdSolution/server/repository/models/member.py`: `TB_EMAIL_VERIFICATION` 모델.
- `mdSolution/server/sql/create_email_verification.sql`: 인증번호 테이블 생성 SQL.
- `docs/profile_settings.md`: SMTP와 DB 설정 절차.

- `mdSolution/server/repository/models/common_code.py`: Oracle `TB_COMMON_CODE.CD_ID` 매핑.
- `mdSolution/server/sql/seed_common_codes.sql`: 표준 단어 데이터 타입 및 검색 기준 초기 코드.

- `mdSolution/server/sql/create_word_id_sequence.sql`: 표준 단어 ID 자동 발급용 Oracle 시퀀스와 기본값.
