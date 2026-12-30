# 신규 DB 설계 (제안, 아직 테이블 생성 안 함)
기존 Oracle의 TB_SCHEMA_INFO, TB_WORD, TB_TERM, TB_FORBIDDEN_WORD를 활용한다.
신규 후보: TB_CONVERSATION, TB_MESSAGE, TB_QUERY_LOG, TB_SQL_VALIDATION, TB_ANALYSIS_RESULT, TB_REPORT, TB_AI_MODEL, TB_BUSINESS_RULE, TB_AI_FEEDBACK, TB_SCHEMA_HISTORY.
기존 테이블을 삭제하거나 마이그레이션을 자동 실행하지 않는다. 읽기 전용 업무 DB 계정과 서비스 DB 계정을 분리한다.
점검: 기존 Alembic env.py는 현재 ZIP에 없는 board/user/comments 모델을 import한다. 마이그레이션 적용 전 보완 필요.
schemaInfo_service는 현재 계정의 스키마 및 PK를 수집하고, 기존 ID의 메타데이터가 달라졌으면 갱신한다. FK 및 삭제 감지는 향후 기능이다. ERD 스키마 pk_yn/py_yn 불일치도 점검한다.
기존 README의 회원가입/로그인 및 create_all 설명과 실제 파일 상태가 다르다. 인증 라우터와 DB 초기화는 추가 확인 및 구현이 필요하다.
