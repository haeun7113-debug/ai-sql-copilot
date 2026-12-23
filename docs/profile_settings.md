# 내정보 변경 기능

`/me`에서 전화번호는 로그인 상태에서 바로 저장하고, 비밀번호는 현재 비밀번호를 확인한 후 변경합니다. 이메일은 새 주소로 보낸 6자리 인증번호를 10분 안에 입력해야 변경됩니다. 인증번호 재발송은 1분 간격이며, 오입력은 5회까지 허용합니다.

## 서버 준비

1. Oracle `SOLDESK_AI` 스키마에 `mdSolution/server/sql/create_email_verification.sql`을 한 번 실행합니다.
2. 서버의 `.env`에 다음 항목을 추가합니다. 실제 계정 정보는 Git에 올리지 않습니다.

```dotenv
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=mailer@example.com
SMTP_PASSWORD=your-smtp-app-password
SMTP_FROM=mailer@example.com
SMTP_USE_SSL=false
```

포트 465의 SSL SMTP 서버를 사용한다면 `SMTP_PORT=465`, `SMTP_USE_SSL=true`로 설정합니다. 설정이 없거나 발송에 실패하면 인증번호 요청 API가 503을 반환하며 이메일은 변경되지 않습니다.

API: `PUT /auth/me` (전화번호), `POST /auth/me/password`, `POST /auth/me/email/send-code`, `POST /auth/me/email/change`.
