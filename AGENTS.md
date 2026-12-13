# 공통 개발 규칙
- React/Vite/TypeScript, FastAPI/uv 구조를 유지한다.
- routers는 요청 처리, services는 로직, schemas는 API 계약, models는 DB 구조를 담당한다.
- AI 학습/추론/평가를 분리하고 ai/<담당 모듈>에서 구현한다.
- main.py, App.tsx, query_pipeline.py, 의존성 파일 수정은 팀 합의 후 진행한다.
- 비밀번호, 실제 업무 데이터, 모델 가중치를 Git에 업로드하지 않는다.
- SQL 실행 전 읽기 전용 계정, AST 기반 검증, 테이블/컬럼 권한, 시간/행 제한을 적용한다. AI 판단만으로 실행하지 않는다.
- feature → develop PR, 검토 및 테스트 후 main 병합.
