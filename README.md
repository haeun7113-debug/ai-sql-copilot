# Team-Project

## 폴더 구조

```text
mdSolution/
├── front/        React + TypeScript + Vite
└── server/       FastAPI + SQLAlchemy + Oracle
```

수업에서 만든 게시판(simple-board-app, simple_board)을 바탕으로 시작합니다. 회원가입·로그인(JWT), 게시글·댓글 CRUD, 페이지네이션, 작성자 권한 확인이 들어 있습니다.
백엔드 파일별 역할과 보안 개념은 [`mdSolution/server/SIMPLE_BOARD_GUIDE.md`](mdSolution/server/SIMPLE_BOARD_GUIDE.md)에 정리되어 있습니다.

## 실행 방법

### 백엔드 (`mdSolution/server`)

```bash
cd mdSolution/server
uv sync                 # .venv 생성 + 패키지 설치 (처음 한 번)
cp .env.example .env    # Windows: copy .env.example .env  → 값 채우기
uv run fastapi dev main.py
```

- Swagger: http://127.0.0.1:8000/docs
- DB 접속 주소는 `repository/database.py`에 `localhost:1521 / freepdb1`로 적혀 있습니다.
  **21c XE를 쓰는 경우 이 부분을 자기 환경(예: `xepdb1` 또는 팀에서 정한 `XE`)에 맞게 바꿔서 실행하세요.**
- 서버가 시작될 때 `create_all`로 테이블이 없으면 자동으로 만들어집니다.

### 프론트엔드 (`mdSolution/front`)

```bash
cd mdSolution/front
npm install             # 처음 한 번
npm run dev
```

- http://localhost:5173
- API 주소는 `src/apis/*.ts`에 `http://127.0.0.1:8000`으로 적혀 있습니다.

## 규칙

- `.env`는 올리지 않습니다. 필요한 키는 `.env.example`에 적어 두고, 실제 값은 git 밖에서 공유합니다.
- `.venv`, `node_modules`는 올리지 않습니다. 각자 `uv sync`, `npm install`로 만듭니다.
- SQL은 21c XE에서도 동작하는 문법만 사용합니다 (`BOOLEAN`, `IF NOT EXISTS`, `FROM` 없는 `SELECT` 금지).
- 테이블 구조를 바꾸면 alembic 마이그레이션 파일도 함께 커밋하고, `revision --autogenerate`는 한 번에 한 사람만 실행합니다.

---

# AI SQL Copilot 확장 개발 안내

## 현재 상태
기존 코드와 구조를 보존하고 AI 확장용 파일을 추가했다. 개발용 /ai/chat 화면과 고정 Mock API만 연결되며, 실제 AI 학습·추론·SQL 실행·분석·인증·보고서는 아직 구현되지 않았다. 위 기존 README의 로그인 및 create_all 설명은 현재 코드와 일부 다르므로 docs/database_plan.md를 참고한다.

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
신규 Mock 단위 테스트 (server 폴더): uv run python -m unittest discover -s tests
주의: 실제 로그인/권한/SQL 검증을 구현하기 전 외부 배포하지 않는다.

## 문서
- docs/project_plan.md: 목적 및 10개 기능
- docs/role_assignment.md: 6인 역할 및 모델 후보
- docs/api_spec.md: API
- docs/ai_interfaces.md: 입출력 합의 초안
- docs/database_plan.md: DB 설계 및 기존 코드 점검 항목
- AGENTS.md: 기존 구조 유지 및 협업 규칙
