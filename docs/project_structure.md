# 프로젝트 구조 및 코드 역할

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
