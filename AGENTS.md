# 공통 개발 규칙
- 기존 mdSolution/front, server 및 기존 기능 파일, 폴더, Git 추적 파일을 임의로 삭제·이동·이름 변경하지 않는다.
- 기존 파일 수정은 꼭 필요한 연결 및 합의된 기능 보완에 한한다.
- 공통 main.py, App.tsx, AppLayout.tsx, query_pipeline.py, DB 설정, lock 파일은 팀 합의 후 수정한다.
- AI 학습·추론 환경은 mdSolution/ai에서 독립 관리한다. 가중치와 민감 데이터는 Git에 올리지 않는다.
- 인증·권한·SQL 검증·읽기 전용 연결 구현 전에는 실제 SQL 실행 및 외부 공개 금지.
- 기능별 feature 브랜치에서 작업하여 develop 대상 PR, 검토 후 main에 병합한다.
