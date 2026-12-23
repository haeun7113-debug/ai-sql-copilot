import hmac
import smtplib
from datetime import timedelta
from email.message import EmailMessage
from hashlib import sha256
from secrets import randbelow

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.config import settings
from core.security import utc_now
from repository.models.member import EmailVerification, User


def _code_hash(user_id: int, email: str, code: str) -> str:
    payload = f"{user_id}:{email}:{code}".encode()
    return hmac.new(settings.secret_key.encode(), payload, sha256).hexdigest()


def send_verification_email(address: str, code: str) -> None:
    if not settings.smtp_host or not settings.smtp_from:
        raise HTTPException(503, "이메일 발송 설정이 필요합니다.")
    message = EmailMessage()
    message["Subject"] = "mdSolution 이메일 변경 인증번호"
    message["From"] = settings.smtp_from
    message["To"] = address
    message.set_content(f"인증번호: {code}\n10분 안에 입력해 주세요.")
    try:
        client_type = smtplib.SMTP_SSL if settings.smtp_use_ssl else smtplib.SMTP
        with client_type(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if not settings.smtp_use_ssl:
                smtp.starttls()
            if settings.smtp_user and settings.smtp_password:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        raise HTTPException(503, "인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.") from exc


def issue_code(db: Session, user: User, email: str) -> None:
    if user.email == email:
        raise HTTPException(400, "현재 이메일과 동일합니다.")
    # Serialize requests per account so the cooldown applies to concurrent requests.
    db.get(User, user.id, with_for_update=True, populate_existing=True)
    now = utc_now()
    item = db.get(EmailVerification, user.id)
    if item and item.sent_at > now - timedelta(seconds=60):
        raise HTTPException(429, "인증번호는 1분 후 다시 요청할 수 있습니다.")
    code = f"{randbelow(1_000_000):06d}"
    send_verification_email(email, code)
    if item is None:
        item = EmailVerification(user_id=user.id)
        db.add(item)
    item.email = email
    item.code_hash = _code_hash(user.id, email, code)
    item.sent_at = now
    item.expires_at = now + timedelta(minutes=10)
    item.attempts = 0
    db.commit()


def change_email(db: Session, user: User, email: str, code: str) -> User:
    user = db.get(User, user.id, with_for_update=True, populate_existing=True)
    item = db.scalar(select(EmailVerification).where(EmailVerification.user_id == user.id).with_for_update())
    if item is None or item.email != email or item.expires_at <= utc_now() or item.attempts >= 5:
        raise HTTPException(400, "인증번호가 없거나 만료되었습니다. 다시 요청해 주세요.")
    if not hmac.compare_digest(item.code_hash, _code_hash(user.id, email, code)):
        item.attempts += 1
        db.commit()
        raise HTTPException(400, "인증번호가 일치하지 않습니다.")
    user.email = email
    db.delete(item)
    db.commit()
    return user
