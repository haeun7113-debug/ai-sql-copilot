# AI SQL Copilot — 협업 시작용

기업 데이터 자연어 조회·분석·보고서 자동화 프로젝트. 6명이 기능별로 웹 서비스와 AI 모델을 개발하고 하나의 서비스로 통합하기 위한 공통 코드 기반이다.

## 1. 프로젝트 배경 및 목표

기존 기업 데이터 분석은 SQL 지식이 필요하고 복잡한 테이블 관계를 이해해야 하며, 반복적인 조회·분석·보고서 작성에 시간이 소요된다. 이를 해결하기 위해 자연어 질문을 입력하면 관련 스키마를 검색하고 SQL을 생성·검증하여 안전하게 조회한 뒤 분석 결과와 보고서를 제공하는 서비스를 목표로 한다.

목표 처리 흐름:

```text
자연어 질문 및 대화 문맥 분석
  → 스키마 수집 및 메타데이터 사전 활용
  → 임베딩/RAG 검색 → 검색 결과 재순위화
  → SQL 생성 → SQL 검증 및 실행
  → 데이터 분석 및 시각화 → 보고서 생성
```

현재는 개발용 Mock 기반 구조이며 실제 DB 조회 및 AI 학습은 이후 담당자가 구현한다.

## 2. 개발 프로그램 및 기술 스택

| 구분 | 프로그램/기술 | 용도 | 상태 |
|---|---|---|---|
| 개발 환경 | VS Code | 코드 작성 및 터미널 실행 | 권장 |
| 프론트엔드 | React 19, TypeScript 5.7, Vite 6 | 화면 구성 및 개발 서버 | 구성됨 |
| 프론트 라우팅 | React Router DOM 7 | 페이지 이동 | 구성됨 |
| 프론트 실행 환경 | Node.js 22 권장, npm | 의존성 설치 및 실행 | 필요 |
| 백엔드 | Python 3.12 이상 3.15 미만, FastAPI | API 및 서비스 로직 | 구성됨 |
| 백엔드 실행 환경 | uv, Uvicorn | 가상환경·패키지 관리 및 서버 실행 | 필요 |
| 환경변수 | pydantic-settings | 백엔드 설정 관리 | 구성됨 |
| API 테스트 | Swagger UI, pytest, httpx | API 확인 및 자동 테스트 | 구성됨 |
| 대상 DB | Oracle, python-oracledb | 기업 데이터 및 스키마 조회 | 연동 예정, 드라이버 선택 의존성 |
| 서비스 DB | MariaDB | 회원·권한·메타데이터·기록 저장 | 설계 후보 |
| 벡터 DB | ChromaDB | 임베딩 저장 및 검색 | 설계 후보 |
| DB 관리 | DBeaver | DB 접속 및 SQL 관리 | 권장 |
| AI 학습 | PyTorch, Transformers, PEFT 등 | 모델 학습 및 평가 | 도입 후보 |
| 협업 | Git, GitHub | 버전 관리 및 PR | 권장 |

Oracle, MariaDB, ChromaDB 및 실제 AI 모델은 초기 Mock 실행에 필요하지 않다. 구체적인 모델과 DB 구성은 팀 합의 후 확정한다.

## 3. 전체 폴더 구조

```text
ai-sql-copilot/
├── frontend/
│   ├── src/
│   │   ├── api/                 # 백엔드 요청 (client.ts, chatApi.ts)
│   │   ├── pages/               # 기능별 화면
│   │   │   ├── DashboardPage/
│   │   │   ├── ConnectionPage/
│   │   │   ├── MetadataPage/
│   │   │   ├── ChatPage/
│   │   │   ├── SqlPage/
│   │   │   ├── AnalysisPage/
│   │   │   ├── ReportPage/
│   │   │   ├── AdminPage/
│   │   │   ├── LoginPage/
│   │   │   └── RegisterPage/
│   │   ├── components/          # 공통 UI 및 레이아웃용 영역
│   │   ├── hooks/               # 재사용 React 로직
│   │   ├── stores/              # 상태 관리
│   │   ├── types/               # TypeScript 데이터 타입
│   │   ├── utils/               # 공통 유틸리티
│   │   ├── styles/              # CSS
│   │   ├── App.tsx              # 앱 구성 및 페이지 경로
│   │   └── main.tsx             # React 진입점
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
├── backend/
│   ├── app/
│   │   ├── core/                # 설정 및 보안 관련 공통 코드
│   │   ├── db/                  # DB 연결 담당 영역
│   │   ├── routers/             # API 요청/응답 처리
│   │   ├── services/            # 기능별 비즈니스 로직
│   │   ├── models/              # DB 모델 담당 영역
│   │   ├── schemas/             # API 입력/출력 규격
│   │   ├── dependencies/        # 공통 의존성 담당 영역
│   │   ├── pipelines/           # AI 통합 처리 흐름
│   │   └── main.py              # FastAPI 진입점
│   ├── migrations/              # DB 구조 변경 관리용
│   ├── tests/                   # 백엔드 테스트
│   ├── .env.example
│   └── pyproject.toml
├── ai/
│   ├── common/                  # 공통 인터페이스
│   ├── intent/                  # 질문 및 문맥 분석
│   ├── embedding/               # 스키마 임베딩 및 검색
│   ├── reranker/                # 검색 결과 재순위화
│   ├── text_to_sql/             # 자연어 SQL 생성
│   ├── sql_repair/              # SQL 오류 탐지 및 수정
│   ├── report/                  # 분석 및 보고서 생성
│   └── checkpoints/            # 모델 가중치 저장용
├── database/
│   ├── oracle/                  # 예시 테이블 및 초기 데이터 SQL
│   └── service/                 # 서비스 DB 설계 영역
├── data/
│   ├── raw/                     # 원본 데이터
│   ├── processed/               # 전처리 데이터
│   ├── training/                # 모델별 학습 데이터
│   └── evaluation/              # 평가 데이터
├── docs/                        # 프로젝트 설계 및 협업 문서
├── .github/                     # PR 양식
├── .gitignore                   # Git 제외 설정
├── AGENTS.md                    # 개발 및 AI 코딩 도구 공통 규칙
├── README.md                    # 프로젝트 설명 및 실행 방법
├── run_backend.py               # 기존 백엔드 실행 도우미 (유지)
└── run_tests.py                 # 테스트 실행 진입점
```

위 구조는 주요 폴더와 파일 중심이며, 빈 개발 영역도 이후 구현을 위한 자리이다. `.gitkeep`은 빈 폴더를 Git에서 유지하기 위한 파일이다.

### AI 모델별 공통 파일

| 파일 | 역할 |
|---|---|
| `train.py` | 모델 학습 |
| `preprocess.py` | 학습 데이터 전처리 |
| `inference.py` | 모델 추론 및 백엔드 연동 |
| `evaluate.py` | 학습 전후 성능 평가 |
| `__init__.py` | Python 패키지 구성 |

`backend/app/pipelines/query_pipeline.py`가 각 AI 모듈을 연결한다. 현재 추론은 Mock이며 학습·평가 파일은 개발용 틀이다.

## 4. docs 문서 내용

| 문서 | 내용 |
|---|---|
| [project_plan.md](docs/project_plan.md) | 프로젝트 원인, 해결 과정, 목표, 현재 개발 범위 |
| [role_assignment.md](docs/role_assignment.md) | 6명 담당 기능, AI 모델, Git 브랜치 및 협업 규칙 |
| [api_spec.md](docs/api_spec.md) | 현재 API 경로, 요청/응답 및 미구현 상태 |
| [ai_interfaces.md](docs/ai_interfaces.md) | AI 모듈별 초기 입출력 규격 및 향후 합의 사항 |

### 4-1. 역할 분배

| 담당 | 브랜치 | AI 모듈 | 웹 기능 |
|---|---|---|---|
| 1 | `feature/schema-rag` | embedding | Oracle, 스키마 수집, RAG |
| 2 | `feature/intent-chat` | intent | 질문 분석, 대화 문맥 |
| 3 | `feature/metadata-rerank` | reranker | 메타데이터 사전, 재순위화 |
| 4 | `feature/text-to-sql` | text_to_sql | SQL 생성 |
| 5 | `feature/sql-security` | sql_repair | 인증, 권한, SQL 검증/실행 |
| 6 | `feature/analysis-report` | report | 분석, 시각화, 보고서 |

5번 담당자의 업무량은 팀에서 조정한다. 공통 파일 변경은 사전에 협의한다.

### 4-2. API 명세 (현재 Mock 기준)

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/health` | 서버 상태 확인 |
| POST | `/api/chat/query` | `{"question":"서울 매출"}` 요청, 고정 예시 ChatResponse 반환 |
| GET | `/api/{기능}/status` | 미구현 기능 상태 (HTTP 501) |
| GET | `/docs` | Swagger UI |

상태 확인용 기능 경로: auth, users, connections, metadata, retrieval, sql, analysis, reports, admin. 인증 및 실제 DB 실행은 비활성 상태이다.

### 4-3. AI 인터페이스 (현재 Mock 기준)

| 모듈 | 입력 | 출력 |
|---|---|---|
| intent | question: str | dict |
| embedding | intent: dict | list[str] |
| reranker | intent: dict, candidates: list[str] | list[str] |
| text_to_sql | intent: dict, candidates: list[str] | str |
| sql_repair | sql: str | dict |
| report | rows: list[dict] | str |

실제 구현 전에 schema ID, DB dialect, 권한 범위, 오류 타입, 대화 문맥, 평가 데이터 형식을 합의한다. 현재 후보는 이름만 사용하며 권한 검사는 미구현이다. SQL 수정 후 반드시 별도의 결정론적 검증을 수행해야 한다.

## 5. 실행 방법 (Windows / VS Code)

### 5-1. 사전 설치 및 확인

Python 3.12~3.14, uv, Node.js 22 권장, Git 및 VS Code를 준비한다. 아래 명령으로 설치 여부를 확인한다.

```bash
python --version
uv --version
node --version
npm --version
git --version
```

압축 해제 또는 Git clone 후 VS Code에서 `ai-sql-copilot` 최상위 폴더를 연다.

### 5-2. 백엔드 실행 (터미널 1)

저장소 루트에서 다음 명령을 실행한다.

```bash
cd backend
uv sync
uv run fastapi dev app/main.py
```

`fastapi dev`는 개발 서버를 실행하며 코드 변경 시 자동 재시작한다. 이미 backend 폴더에 있다면 `cd backend`는 생략한다.

- Swagger: http://localhost:8000/docs
- 상태 확인: http://localhost:8000/api/health
- `app/main.py`에서 저장소 최상위 AI 패키지의 import 경로를 설정한다.
- 기존 `run_backend.py`는 호환성을 위해 삭제하지 않고 유지한다.
- 저장소 루트에서 직접 실행하려면 `uv run --project backend fastapi dev backend/app/main.py`를 사용할 수 있다.

### 5-3. 프론트엔드 실행 (터미널 2)

새 터미널을 열고 저장소 루트에서 실행한다.

```bash
cd frontend
npm install
npm run dev
```

웹 접속: http://localhost:5173

AI 채팅 페이지에서 질문을 입력하고 분석 요청을 눌러 Mock 응답을 확인한다. 프론트와 백엔드 서버를 모두 실행해야 한다. 종료는 각 터미널에서 `Ctrl+C`를 누른다.

### 5-4. 환경변수

초기 Mock 모드는 기본값으로 실행 가능하다. 설정이 필요한 경우 각 `.env.example`을 같은 폴더의 `.env`로 복사한다.

| 위치 | 변수 | 용도 |
|---|---|---|
| backend/.env | APP_MODE=mock | 개발 모드 |
| backend/.env | ORACLE_USER | Oracle 계정 |
| backend/.env | ORACLE_PASSWORD | Oracle 비밀번호 |
| backend/.env | ORACLE_DSN | Oracle 접속 주소 |
| backend/.env | SERVICE_DATABASE_URL | 서비스 DB 접속 설정 |
| frontend/.env | VITE_API_URL=http://localhost:8000 | 백엔드 주소 |

실제 비밀번호는 GitHub에 올리지 않는다. 환경변수 설정만으로 실제 DB/AI 기능이 활성화되는 것은 아니다.

### 5-5. 테스트 및 빌드

저장소 루트에서 백엔드 테스트:

```bash
uv run --project backend python run_tests.py
```

프론트엔드 폴더에서 빌드:

```bash
cd frontend
npm run build
```

## 6. 공통 개발 규칙 — 기존 폴더 및 파일 유지 (필수)

**기존 프로젝트 폴더와 파일을 임의로 삭제, 이동, 이름 변경하거나 전체 구조를 교체하지 않는다.**

- 사용하지 않는 것처럼 보이는 빈 폴더, `.gitkeep`, 초기 API, Mock 코드도 담당 기능 개발 및 통합을 위한 기반이므로 임의 삭제하지 않는다.
- 기존 폴더 구조 안에서 담당 파일을 수정하거나 필요한 파일·하위 폴더를 추가한다.
- 담당하지 않는 기능 및 다른 팀원의 코드는 임의로 삭제하거나 덮어쓰지 않는다.
- `main.py`, `App.tsx`, `query_pipeline.py`, 공통 인터페이스, 의존성 파일 등 공통 파일 변경은 팀 합의 후 진행한다.
- 구조 변경 또는 삭제가 불가피하면 영향 범위를 확인하고 팀원 합의 및 PR 검토를 먼저 받는다.
- Codex 등 AI 코딩 도구를 사용할 때도 동일한 규칙과 [AGENTS.md](AGENTS.md)를 적용한다.
- routers는 요청 처리, services는 로직, schemas는 API 계약, models는 DB 구조를 담당한다. AI 학습·추론·평가는 분리한다.
- 실제 환경변수, 업무 데이터, 모델 가중치를 Git에 올리지 않는다.
- SQL 실행은 읽기 전용 계정, AST 검증, 테이블·컬럼 접근 권한, 실행 시간 및 행 수 제한을 적용한 이후에만 허용한다. AI 판단만으로 실행하지 않는다.

## 7. GitHub 협업 방법

최초 업로드 담당자는 GitHub에서 새 빈 저장소를 만들고 저장소 루트에서 실행한다.

```bash
 git init -b main
 git add .
 git commit -m "chore: initialize AI SQL Copilot starter"
 git remote add origin <저장소_URL>
 git push -u origin main
 git switch -c develop
 git push -u origin develop
```

`<저장소_URL>`은 실제 저장소 주소로 변경한다. 팀원은 clone 후 develop 기준으로 담당 브랜치를 생성한다. 예시:

```bash
git clone <저장소_URL>
cd ai-sql-copilot
git switch develop
git pull origin develop
git switch -c feature/schema-rag
```

개발 후 커밋하고 담당 브랜치에 push한 뒤 develop 대상으로 PR을 생성한다. 테스트 및 검토 후 병합하며 main에서 직접 개발하지 않는다. 최초 인터넷 연결 환경에서 생성된 `uv.lock`, `package-lock.json`은 팀 개발 환경 통일을 위해 커밋한다.

## 8. 현재 구현 범위 및 주의사항

- 구현된 기반: 공통 화면, API 라우터, 6개 Mock 추론 모듈, 통합 파이프라인, 테스트 코드, Oracle 예시 SQL, 협업 문서.
- 미구현: 인증, 실제 DB 연결, 권한 검증, 실제 SQL 실행, AI 모델 학습, 실제 보고서 다운로드.
- Oracle 예시 SQL은 운영 DB에 실행하지 않는다. 현재 Mock에서는 생성 SQL을 실행하지 않는다.
- MariaDB와 Vector DB는 설계 후보이며 초기 실행에 설치하지 않는다.
- 인증과 보안 기능이 구현되기 전에는 개발용 localhost에서만 실행하고 외부에 배포하지 않는다.
