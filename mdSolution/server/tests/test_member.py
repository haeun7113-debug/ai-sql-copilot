import unittest
from datetime import timedelta
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.dialects.oracle import NUMBER, VARCHAR2
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from core.security import token_hash, utc_now
from main import app
from repository.database import get_db
from repository.models.free_board import FreeBoard
from repository.models.member import BoardOwner, EmailVerification, User, UserSession
from repository.models.schema_model import SchemaInfo
from services.member import password_hash, verify_password


@compiles(NUMBER, "sqlite")
def sqlite_number(type_, compiler, **kw):
    return "NUMERIC"


@compiles(VARCHAR2, "sqlite")
def sqlite_varchar(type_, compiler, **kw):
    return compiler.visit_VARCHAR(type_, **kw)


class RoleAccessTests(unittest.TestCase):
    def test_dictionary_access_by_role(self):
        from core.security import get_current_user

        # 역할 검사는 실제 라우터에서 실행하고 인증 및 데이터 접근만 대체한다.
        with patch.dict(app.dependency_overrides, {get_db: lambda: None}), \
                patch("routers.schemaInfo_router.insert_schema_info", return_value={}) as collect, \
                patch("routers.word_router.delete", return_value=1) as remove, \
                TestClient(app) as client:
            actions = [
                ("POST", "/dict/forbiddenWord"),
                ("PUT", "/dict/forbiddenWord/1"),
                ("POST", "/dict/words"),
                ("PUT", "/dict/words/1"),
                ("DELETE", "/dict/words/1"),
                ("POST", "/dict/terms"),
                ("POST", "/schemaInfo/collect"),
            ]
            for role in (None, "C", "D", "M"):
                if role:
                    user = User(auth=role)
                    app.dependency_overrides[get_current_user] = lambda: user
                for method, url in actions:
                    # 허용된 요청 중 본문이 필요한 경우에만 입력 검증(422)에 도달한다.
                    allowed = 200 if method == "DELETE" or url.endswith("/collect") else 422
                    expected = {None: 401, "C": 403}.get(role, allowed)
                    if role == "D" and method == "POST" and url in ("/dict/terms", "/dict/words"):
                        expected = 403
                    if role == "D" and url.startswith("/dict/forbiddenWord"):
                        expected = 403
                    with self.subTest(role=role, method=method, url=url):
                        response = client.request(method, url)
                        self.assertEqual(response.status_code, expected)
            self.assertEqual(collect.call_count, 2)
            self.assertEqual(remove.call_count, 2)


class MemberTests(unittest.TestCase):
    password = "examplePassword!1"

    def setUp(self):
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
            execution_options={"schema_translate_map": {"SOLDESK_AI": None}},
        )
        self.engine = engine
        self.addCleanup(engine.dispose)

        @event.listens_for(engine, "before_cursor_execute", retval=True)
        def replace_oracle_lock(conn, cursor, statement, parameters, context, executemany):
            if statement.startswith("LOCK TABLE SOLDESK_AI.TB_USER "):
                return "SELECT 1", parameters
            return statement, parameters

        for model in (User, UserSession, EmailVerification, FreeBoard, BoardOwner, SchemaInfo):
            model.__table__.create(engine)

        def test_db():
            with Session(engine) as db:
                yield db

        app.dependency_overrides[get_db] = test_db
        self.addCleanup(app.dependency_overrides.pop, get_db)
        self.client = self.enterContext(TestClient(app))

    def signup(self, user_id="member", **fields):
        return self.client.post("/auth/signup", json={
            "user_id": user_id, "password": self.password,
            "password_confirmation": self.password, "user_nm": "테스트 사용자", **fields,
        })

    def seed(self, user_id, auth, user_pw=None):
        with Session(self.engine) as db:
            next_id = len(db.scalars(select(User.id)).all()) + 10
            db.add(User(
                id=next_id, user_id=user_id, user_pw=user_pw or password_hash.hash(self.password),
                user_nm=user_id, auth=auth,
            ))
            db.commit()
            return next_id

    def login(self, user_id):
        return self.client.post("/auth/login", json={"user_id": user_id, "password": self.password})

    def headers(self, user_id):
        result = self.login(user_id)
        self.assertEqual(result.status_code, 200, result.text)
        return {"Authorization": f"Bearer {result.json()['access_token']}"}

    def test_check_id_and_signup_race(self):
        response = self.client.get("/auth/check-id", params={"user_id": " member "})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["available"])
        self.assertEqual(self.signup().status_code, 201)
        self.assertFalse(self.client.get("/auth/check-id", params={"user_id": " member "}).json()["available"])
        self.assertEqual(self.signup().status_code, 409)
        self.assertFalse(self.client.get("/auth/check-id", params={"user_id": "   "}).json()["available"])
        self.assertFalse(self.client.get("/auth/check-id", params={"user_id": "가" * 20}).json()["available"])
        self.assertEqual(self.client.get("/auth/check-id", params={"user_id": ""}).status_code, 422)

    def test_signup_and_sessions(self):
        result = self.signup()
        self.assertEqual(result.status_code, 201, result.text)
        self.assertEqual(result.json()["auth"], "C")
        self.assertIsNone(result.json()["email"])
        self.assertIsNone(result.json()["phone"])
        self.assertNotIn("user_pw", result.json())
        self.assertEqual(self.signup().status_code, 409)
        login = self.login("member")
        self.assertEqual(login.status_code, 200, login.text)
        self.assertEqual(login.json()["expires_in"], 28800)
        token = login.json()["access_token"]
        with Session(self.engine) as db:
            user = db.get(User, result.json()["id"])
            self.assertTrue(user.user_pw.startswith("$argon2id$"))
            entry = db.get(UserSession, token_hash(token))
            self.assertIsNotNone(entry)
            self.assertIsNone(db.get(UserSession, token))
            self.assertLess(abs(entry.expires_at - (utc_now() + timedelta(hours=8))), timedelta(seconds=10))
        headers = {"Authorization": f"Bearer {token}"}
        self.assertEqual(self.client.get("/auth/me", headers=headers).json()["user_id"], "member")
        self.assertEqual(self.client.post("/auth/logout", headers=headers).status_code, 204)
        self.assertEqual(self.client.get("/auth/me", headers=headers).status_code, 401)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(UserSession, token_hash(token)))

    def test_update_current_profile(self):
        user_id = self.seed("owner", "C")
        self.seed("other", "D")
        headers = self.headers("owner")
        self.assertEqual(self.client.put("/auth/me", json={"phone": "010-1234-5678"}).status_code, 401)
        for invalid in ({"email": "owner@example.com"}, {"auth": "M"}, {"phone": "abc"}):
            self.assertEqual(self.client.put("/auth/me", json=invalid, headers=headers).status_code, 422)
        response = self.client.put("/auth/me", json={"phone": "010-1234-5678"}, headers=headers)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["phone"], "010-1234-5678")
        self.assertIsNone(response.json()["email"])
        self.assertEqual(self.client.put("/auth/me", json={"phone": ""}, headers=headers).json()["phone"], None)
        self.assertEqual(self.client.get("/auth/me", headers=self.headers("other")).json()["user_nm"], "other")

        current = self.password
        next_password = "newPassword!987"
        path = "/auth/me/password"
        payload = {"password": current, "new_password": next_password, "new_password_confirmation": next_password}
        self.assertEqual(self.client.post(path, json=payload).status_code, 401)
        self.assertEqual(self.client.post(path, json={**payload, "password": "wrong"}, headers=headers).status_code, 403)
        self.assertEqual(self.client.post(path, json={**payload, "new_password_confirmation": "different"}, headers=headers).status_code, 422)
        self.assertEqual(self.client.post(path, json=payload, headers=headers).status_code, 204)
        with Session(self.engine) as db:
            user = db.get(User, user_id)
            self.assertTrue(verify_password(next_password, user.user_pw))
        self.assertEqual(self.login("owner").status_code, 401)
        self.assertEqual(self.client.get("/auth/me", headers=headers).status_code, 200)

    def test_email_change_requires_code(self):
        user_id = self.seed("owner", "C")
        headers = self.headers("owner")
        send_path = "/auth/me/email/send-code"
        change_path = "/auth/me/email/change"
        email = "new@example.com"
        self.assertEqual(self.client.post(send_path, json={"email": email}).status_code, 401)
        self.assertEqual(self.client.post(change_path, json={"email": email, "code": "123456"}, headers=headers).status_code, 400)
        with patch("services.email_verification.send_verification_email") as send:
            response = self.client.post(send_path, json={"email": email}, headers=headers)
            self.assertEqual(response.status_code, 204, response.text)
            code = send.call_args.args[1]
            self.assertEqual(len(code), 6)
            self.assertEqual(self.client.post(send_path, json={"email": email}, headers=headers).status_code, 429)
            self.assertEqual(self.client.post(change_path, json={"email": "other@example.com", "code": code}, headers=headers).status_code, 400)
            self.assertEqual(self.client.post(change_path, json={"email": email, "code": "999999" if code != "999999" else "888888"}, headers=headers).status_code, 400)
            self.assertIsNone(self.client.get("/auth/me", headers=headers).json()["email"])
            response = self.client.post(change_path, json={"email": email, "code": code}, headers=headers)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["email"], email)
            self.assertEqual(self.client.post(change_path, json={"email": email, "code": code}, headers=headers).status_code, 400)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(EmailVerification, user_id))

    def test_email_code_attempt_limit_and_expiry(self):
        user_id = self.seed("owner", "C")
        headers = self.headers("owner")
        email = "owner-new@example.com"
        send_path = "/auth/me/email/send-code"
        change_path = "/auth/me/email/change"
        with patch("services.email_verification.send_verification_email") as send:
            self.assertEqual(self.client.post(send_path, json={"email": email}, headers=headers).status_code, 204)
            code = send.call_args.args[1]
            wrong = "999999" if code != "999999" else "888888"
            for _ in range(5):
                self.assertEqual(self.client.post(change_path, json={"email": email, "code": wrong}, headers=headers).status_code, 400)
            self.assertEqual(self.client.post(change_path, json={"email": email, "code": code}, headers=headers).status_code, 400)
            with Session(self.engine) as db:
                item = db.get(EmailVerification, user_id)
                item.sent_at = utc_now() - timedelta(minutes=2)
                db.commit()
            self.assertEqual(self.client.post(send_path, json={"email": email}, headers=headers).status_code, 204)
            code = send.call_args.args[1]
            with Session(self.engine) as db:
                item = db.get(EmailVerification, user_id)
                item.expires_at = utc_now() - timedelta(seconds=1)
                db.commit()
            self.assertEqual(self.client.post(change_path, json={"email": email, "code": code}, headers=headers).status_code, 400)
            self.assertIsNone(self.client.get("/auth/me", headers=headers).json()["email"])

    def test_validation_and_expiration(self):
        invalid = self.signup(password="plaintext", phone="invalid")
        self.assertEqual(invalid.status_code, 422)
        self.assertNotIn("plaintext", invalid.text)
        self.assertEqual(self.signup(password_confirmation="differentPass1").status_code, 422)
        self.assertEqual(self.signup(email="invalid").status_code, 422)
        self.assertEqual(self.signup(auth="M").status_code, 422)
        self.seed("legacy", "C", user_pw="legacy format")
        self.assertEqual(self.login("legacy").status_code, 401)
        self.seed("invalid", None)
        self.assertEqual(self.login("invalid").status_code, 403)
        user_id = self.seed("expires", "C")
        with Session(self.engine) as db:
            db.add(UserSession(token_hash=token_hash("expired"), user_id=user_id, expires_at=utc_now()))
            db.commit()
        self.assertEqual(self.client.get("/auth/me", headers={"Authorization": "Bearer expired"}).status_code, 401)

    def test_roles_and_direct_api_access(self):
        master_id = self.seed("master", "M")
        self.seed("developer", "D")
        user_id = self.seed("customer", "C")
        master = self.headers("master")
        developer = self.headers("developer")
        customer = self.headers("customer")
        self.assertEqual(self.client.get("/admin/users").status_code, 401)
        for headers in (developer, customer):
            self.assertEqual(self.client.get("/admin/users", headers=headers).status_code, 403)
            self.assertEqual(self.client.patch(f"/admin/users/{user_id}/role", headers=headers, json={"auth": "D"}).status_code, 403)
            self.assertEqual(self.client.post("/notices", headers=headers, json={}).status_code, 403)
        self.assertEqual(self.client.get("/schemaInfo/list", headers=customer).status_code, 403)
        self.assertEqual(self.client.get("/schemaInfo/erd", headers=developer).status_code, 200)
        self.assertEqual(self.client.get("/schemaInfo/erd", headers=master).status_code, 200)
        self.assertEqual(self.client.get("/ai/chat/health", headers=customer).status_code, 200)
        filters = {"keyword": "cust", "role": "C"}
        result = self.client.get("/admin/users", headers=master, params=filters)
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["counts"], {"M": 1, "D": 1, "C": 1})
        self.assertEqual([item["id"] for item in result.json()["items"]], [user_id])
        self.assertEqual(self.client.patch(f"/admin/users/{master_id}/role", headers=master, json={"auth": "C"}).status_code, 403)
        result = self.client.patch(f"/admin/users/{user_id}/role", headers=master, json={"auth": "D"})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["auth"], "D")
        self.assertEqual(self.client.get("/auth/me", headers=customer).status_code, 401)
        self.assertEqual(self.client.get("/auth/me", headers=self.headers("customer")).json()["auth"], "D")
        self.seed("other_master", "M")
        self.assertEqual(self.client.get("/admin/users", headers=master).status_code, 403)

    def test_board_ownership(self):
        owner_id = self.seed("owner", "C")
        self.seed("viewer", "C")
        owner = self.headers("owner")
        viewer = self.headers("viewer")
        path = "/dict/free-boards"
        content = {"title": "제목", "content": "내용", "writer": "위조 작성자"}
        self.assertEqual(self.client.post(path, json=content).status_code, 401)
        created = self.client.post(path, json=content, headers=owner)
        self.assertEqual(created.status_code, 200, created.text)
        board_id = created.json()["id"]
        detail = f"{path}/{board_id}"
        with Session(self.engine) as db:
            self.assertEqual(db.get(BoardOwner, board_id).user_id, owner_id)
            legacy = FreeBoard(title="이전 글", content="이전 내용", writer="owner")
            db.add(legacy)
            db.commit()
            legacy_id = legacy.id
        fetched = self.client.get(detail, headers=owner).json()
        self.assertEqual(fetched["writer"], "owner")
        self.assertTrue(fetched["can_edit"])
        self.assertFalse(self.client.get(detail, headers=viewer).json()["can_edit"])
        self.assertEqual(self.client.delete(f"{path}/{legacy_id}", headers=owner).status_code, 403)
        self.assertEqual(self.client.put(detail, headers=viewer, json=content).status_code, 403)
        self.assertEqual(self.client.delete(detail, headers=viewer).status_code, 403)
        self.assertEqual(self.client.put(detail, headers=owner, json=content).status_code, 200)
        self.assertEqual(self.client.delete(detail, headers=owner).status_code, 200)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(FreeBoard, board_id))
            self.assertIsNone(db.get(BoardOwner, board_id))

    def test_openapi_bearer(self):
        self.assertEqual(self.client.get("/docs").status_code, 200)
        spec = self.client.get("/openapi.json").json()
        self.assertEqual(spec["components"]["securitySchemes"]["HTTPBearer"]["scheme"], "bearer")
        self.assertEqual(spec["paths"]["/admin/users"]["get"]["security"], [{"HTTPBearer": []}])

    def test_board_create_rolls_back_when_ownership_insert_fails(self):
        owner_id = self.seed("owner", "C")
        headers = self.headers("owner")
        with Session(self.engine) as db:
            db.add(BoardOwner(board_id=1, user_id=owner_id))
            db.commit()
        with self.assertRaises(IntegrityError):
            self.client.post("/dict/free-boards", json={"title": "제목", "content": "내용"}, headers=headers)
        with Session(self.engine) as db:
            self.assertIsNone(db.get(FreeBoard, 1))
