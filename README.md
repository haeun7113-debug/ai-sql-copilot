# Team-Project

## 폴더 구조

```text
mdSolution/
├── front/        React + TypeScript + Vite
└── server/       FastAPI + SQLAlchemy + Oracle
```

수업에서 만든 게시판을 바탕으로 Oracle 회원 인증, 공지사항, 자유게시판, 데이터 사전과 AI SQL Copilot 화면을 제공합니다.

## 실행 방법

### 백엔드 (`mdSolution/server`)

```bash
cd mdSolution/server
uv sync                 # .venv 생성 + 패키지 설치 (처음 한 번)
cp .env.example .env    # Windows: copy .env.example .env  → 값 채우기
uv run fastapi dev main.py
```

- Swagger: http://127.0.0.1:8000/docs
- 백엔드는 `SOLDESK_AI` 스키마가 있는 Oracle 서비스 `XEPDB1`에 접속합니다. 현재 로컬 포워딩 주소는 `localhost:1522`이며 Oracle 서버의 포트는 `1521`입니다.
- `.env`의 `ORACLE_USER`, `ORACLE_PASSWORD`, `SECRET_KEY`를 설정합니다. 서버 시작 시 기존 테이블을 그대로 사용합니다.

### 프론트엔드 (`mdSolution/front`)

```bash
cd mdSolution/front
npm install             # 처음 한 번
npm run dev
```

- http://localhost:5173
- API 주소는 `src/apis/*.ts`에 `http://127.0.0.1:8000`으로 적혀 있습니다.

## 회원 기능

- 메인페이지 상단의 **로그인** 버튼으로 로그인 화면에 이동합니다. 로그인 후 상단 **내 정보**에서 계정 정보와 로그아웃을 확인할 수 있습니다. 가입은 로그인 화면의 **회원가입** 링크를 사용합니다. 이름과 아이디, 10자 이상의 비밀번호 및 확인이 필요합니다. 이메일과 전화번호는 선택입니다.
- 가입 계정은 항상 일반 사용자(C)입니다. 마스터(M)는 `/admin/users`에서 회원을 검색·필터링하고 일반 사용자(C)와 개발자(D) 사이의 권한을 변경할 수 있습니다. 개발자와 마스터는 데이터 사전, 스키마, AI 모델 화면에 접근할 수 있습니다. 공지 작성·수정·삭제는 마스터 권한이 필요합니다.
- 로그인 토큰은 8시간 유효하며 브라우저 탭의 세션 저장소에 보관합니다. DB에는 SHA-256으로 해시한 토큰만 저장합니다. 로그아웃은 해당 세션을 폐기하고 권한 변경은 대상 회원의 기존 세션을 모두 폐기합니다.
- 상단 **내 정보 → 정보 수정**에서 현재 비밀번호를 확인한 뒤 이메일과 전화번호를 변경할 수 있습니다. 이름은 읽기 전용입니다. 이메일이나 전화번호를 비워 저장하면 해당 연락처가 삭제됩니다. Swagger에서는 `POST /auth/me/verify-password`로 비밀번호를 확인하고, `PUT /auth/me`로 저장할 때 현재 비밀번호를 함께 전송합니다.
- 자유게시판 작성자는 로그인 아이디로 표시합니다. 게시글과 `TB_BOARD_OWNER` 저장은 같은 트랜잭션에서 처리합니다. 기존 소유권이 없는 게시글은 조회할 수 있으며 수정과 삭제는 소유권이 등록된 작성자에게만 허용됩니다.
- Swagger에서 `POST /auth/signup`, `POST /auth/login`을 호출한 뒤 로그인 응답의 `access_token`을 **Authorize**에 입력합니다. `GET /auth/me`, `POST /auth/logout`과 마스터 전용 `GET /admin/users`, `PATCH /admin/users/{id}/role`을 확인할 수 있습니다.

### 기존 Oracle 스키마 점검

- 실측한 `TB_USER`에는 ID를 생성하는 Identity, 시퀀스, 기본값, 트리거가 없고 `USER_ID`의 고유 제약도 없습니다. 앱은 가입 트랜잭션에서 테이블 잠금을 획득한 후 아이디 중복을 확인하고 최대 ID 다음 번호를 배정합니다. 운영에서 앱 외부에도 회원 등록 경로가 있다면 동일한 ID 발급 규칙과 DB 고유 제약을 검토해야 합니다.
- 점검 시점에 기존 회원과 마스터가 없었습니다. 초기 마스터는 팀이 승인한 가입 계정을 DB 관리자가 지정해야 합니다. 마스터 중복 방지는 아래 Oracle 함수 기반 고유 인덱스를 제안합니다. 적용 전 기존 `AUTH='M'` 레코드 수를 확인하고 DBA 검토를 거칩니다.

  ```sql
  CREATE UNIQUE INDEX SOLDESK_AI.UX_TB_USER_ONE_MASTER
  ON SOLDESK_AI.TB_USER (CASE WHEN AUTH = 'M' THEN 1 END);
  ```

- 연결한 스키마에서 기존 게시판 본문 테이블 `TB_FREE_BOARD`의 컬럼 및 Identity ID를 확인했습니다. 자유게시판 본문은 이 테이블에서 사용하고 소유권은 `TB_BOARD_OWNER`에서 관리합니다.
- Argon2로 확인할 수 없는 기존 비밀번호가 있는 환경에서는 본인 확인을 거친 재설정을 권장합니다. 재설정 시 Argon2 해시를 저장하고 해당 회원 세션을 함께 폐기합니다.

## 규칙

- `.env`는 올리지 않습니다. 필요한 키는 `.env.example`에 적어 두고, 실제 값은 git 밖에서 공유합니다.
- `.venv`, `node_modules`는 올리지 않습니다. 각자 `uv sync`, `npm install`로 만듭니다.
- SQL은 21c XE에서도 동작하는 문법만 사용합니다 (`BOOLEAN`, `IF NOT EXISTS`, `FROM` 없는 `SELECT` 금지).
- 테이블 구조를 바꾸면 alembic 마이그레이션 파일도 함께 커밋하고, `revision --autogenerate`는 한 번에 한 사람만 실행합니다.

---

# AI SQL Copilot 확장 개발 안내

## 현재 상태
로그인 후 `/ai/chat`에서 고정 Mock 응답을 확인할 수 있습니다. 실제 AI 학습·추론·SQL 실행·분석·보고서 및 AI 모델 운영 기능은 개발 예정입니다.

## 추가 구조
```text
mdSolution/
├── front/  # 기존 React/Vite + AI 페이지, API, 컴포넌트
├── server/ # 기존 FastAPI/Oracle + 신규 routers/services/schemas,
│           # repository/models, clients, pipelines, tests
└── ai/     # 6개 모델별 학습/전처리/평가/추론, serving, 독립 환경
data/       # 학습 및 평가 데이터 자리
docs/       # 역할, API, AI 계약, DB 계획
```

## 실행
기존 server의 Python 3.14 이상 및 uv.lock, front의 package-lock.json을 그대로 유지한다.
Windows PowerShell에서 서버 준비:
```powershell
cd mdSolution/server
uv sync
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# .env의 실제 Oracle 계정과 SECRET_KEY를 설정 (기존 설정을 덮어쓰지 않도록 주의)
uv run fastapi dev main.py
```
기존 .env가 있으면 복사 생략. 실제 DB 주소는 repository/database.py의 localhost:1522/XEPDB1 확인.
Swagger: http://localhost:8000/docs
프론트는 새 터미널에서 저장소 루트 기준:
```bash
cd mdSolution/front
npm install
npm run dev
```
http://localhost:5173/ai/chat 에서 고정 예시를 확인한다.
AI 환경 별도 실행: mdSolution/ai/README.md 참고.
서버 폴더에서 Mock 및 회원 API 테스트를 실행합니다.

```bash
uv run python -m unittest discover -s tests
```

실제 SQL 생성·검증·실행 기능의 외부 공개는 프로젝트의 읽기 전용 연결과 검증 절차가 준비된 뒤 진행합니다.

## 문서
- docs/project_plan.md: 목적 및 10개 기능
- docs/role_assignment.md: 6인 역할 및 모델 후보
- docs/api_spec.md: API
- docs/ai_interfaces.md: 입출력 합의 초안
- docs/database_plan.md: DB 설계 및 기존 코드 점검 항목
- AGENTS.md: 기존 구조 유지 및 협업 규칙
