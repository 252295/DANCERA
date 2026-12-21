import hashlib
import hmac
import os
import secrets
import smtplib
import time
import uuid
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, JSON, String, UniqueConstraint, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from .catalog import CHALLENGES, LESSONS, STYLES

ROOT = Path(__file__).resolve().parent.parent
UPLOAD_DIR = Path(os.getenv("DANCERA_UPLOAD_DIR", str(ROOT / "private_uploads"))).resolve()
MAX_VIDEO_BYTES = 100 * 1024 * 1024
MAX_USER_VIDEO_BYTES = 500 * 1024 * 1024
PRODUCTION = os.getenv("DANCERA_ENV") == "production"
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{ROOT / 'dancera.db'}")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
app = FastAPI(title="DANCERA API", version="1.0.0")

def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    username: Mapped[str] = mapped_column(String(40), unique=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    phone: Mapped[str] = mapped_column(String(40), default="")
    country: Mapped[str] = mapped_column(String(80), default="")
    password_hash: Mapped[str] = mapped_column(String(300), default="")
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    guest: Mapped[bool] = mapped_column(Boolean, default=False)
    role: Mapped[str] = mapped_column(String(20), default="trainee")
    plan: Mapped[str] = mapped_column(String(20), default="free")
    preferences: Mapped[dict] = mapped_column(JSON, default=dict)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)
    avatar: Mapped[str] = mapped_column(String(500), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class LoginSession(Base):
    __tablename__ = "sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    expires: Mapped[datetime] = mapped_column(DateTime)

class ActionToken(Base):
    __tablename__ = "action_tokens"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(20))
    expires: Mapped[datetime] = mapped_column(DateTime)

class Learning(Base):
    __tablename__ = "learning"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    lesson_id: Mapped[str] = mapped_column(String(40))
    steps: Mapped[list] = mapped_column(JSON, default=list)
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class Saved(Base):
    __tablename__ = "saved"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", "kind"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    lesson_id: Mapped[str] = mapped_column(String(40))
    kind: Mapped[str] = mapped_column(String(20))

class Collection(Base):
    __tablename__ = "collections"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(80))
    lessons: Mapped[list] = mapped_column(JSON, default=list)

class Activity(Base):
    __tablename__ = "activity"
    __table_args__ = (UniqueConstraint("user_id", "day"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    day: Mapped[date] = mapped_column(Date)
    seconds: Mapped[int] = mapped_column(Integer, default=0)

class ChallengeResult(Base):
    __tablename__ = "challenge_results"
    __table_args__ = (UniqueConstraint("user_id", "challenge_id", "period_key"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    challenge_id: Mapped[str] = mapped_column(String(40))
    period_key: Mapped[str] = mapped_column(String(20))
    xp: Mapped[int] = mapped_column(Integer)

class Notice(Base):
    __tablename__ = "notices"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    message: Mapped[str] = mapped_column(String(300))
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

class PracticeVideo(Base):
    __tablename__ = "practice_videos"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(100))
    storage_name: Mapped[str] = mapped_column(String(80))
    content_type: Mapped[str] = mapped_column(String(30))
    size: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)

Base.metadata.create_all(engine)

def db_session():
    with Session(engine) as db:
        yield db

def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()

def hash_password(password):
    salt = secrets.token_bytes(16)
    value = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)
    return f"scrypt:{salt.hex()}:{value.hex()}"

def check_password(password, stored):
    try:
        _, salt, value = stored.split(":")
        actual = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
        return hmac.compare_digest(actual.hex(), value)
    except (ValueError, TypeError):
        return False

@app.middleware("http")
async def protect_requests(request: Request, call_next):
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.url.path.startswith("/api"):
        origin = request.headers.get("origin")
        allowed = set(filter(None, os.getenv("DANCERA_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000,http://localhost:8000").split(",")))
        if origin and origin not in allowed:
            return Response("Origin not allowed", status_code=403)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    return response

def request_token(request: Request):
    authorization = request.headers.get("authorization", "")
    if authorization.startswith("Bearer "):
        return authorization[7:]
    return request.cookies.get("dancera_session", "")

def current_user(request: Request, db: Session = Depends(db_session)):
    token = request_token(request)
    session = db.get(LoginSession, digest(token)) if token else None
    if not session or session.expires < now():
        raise HTTPException(401, "Please sign in to continue.")
    user = db.get(User, session.user_id)
    if not user:
        raise HTTPException(401, "Account not found.")
    return user

def set_session(db, user, response, remember=True, mobile=False):
    token = secrets.token_urlsafe(32)
    days = 30 if remember else 1
    db.add(LoginSession(token_hash=digest(token), user_id=user.id, expires=now()+timedelta(days=days)))
    db.commit()
    if mobile:
        response.headers["Cache-Control"] = "no-store"
    else:
        response.set_cookie("dancera_session", token, httponly=True, secure=PRODUCTION, samesite="lax", max_age=days*86400 if remember else None, path="/")
    return token

def is_mobile(request):
    return request.headers.get("x-dancera-client") == "mobile"

def notice(db, user, message):
    db.add(Notice(user_id=user.id, message=message))

def refresh_notices(db, user):
    """Generate at most one of each scheduled notice per local server period."""
    today = date.today()
    settings = user.settings or {}
    start = datetime.combine(today, datetime.min.time())
    candidates = []
    if settings.get("reminders", True):
        candidates.append(("Daily practice reminder: take a few minutes to move.", start))
        candidates.append(("New daily challenge: The 8-count bounce.", start))
    if settings.get("summaries", True):
        week_start = start - timedelta(days=today.weekday())
        count = len(db.scalars(select(Learning).where(Learning.user_id == user.id, Learning.completed == True, Learning.updated_at >= week_start)).all())
        candidates.append((f"Weekly progress summary: {count} lessons completed this week.", week_start))
    if settings.get("recommendations", True):
        preferred = (user.preferences or {}).get("styles", [])
        lesson = next((l for l in LESSONS if l["style"] in preferred and not l["premium"]), LESSONS[0])
        candidates.append((f"Tutorial recommendation: {lesson['title']}.", start))
    for message, since in candidates:
        prefix = message.split(":")[0] + ":"
        exists = db.scalar(select(Notice).where(Notice.user_id == user.id, Notice.message.startswith(prefix), Notice.created_at >= since))
        if not exists:
            notice(db, user, message)
    db.commit()

def public_user(user):
    return {"id": user.id, "name": user.name, "username": user.username, "email": user.email, "phone": user.phone,
            "country": user.country, "verified": user.verified, "guest": user.guest, "plan": user.plan,
            "preferences": user.preferences or {}, "settings": user.settings or {}, "avatar": user.avatar}

def snapshot(db, user):
    uid = user.id
    learning = db.scalars(select(Learning).where(Learning.user_id == uid).order_by(Learning.updated_at.desc())).all()
    saved = db.scalars(select(Saved).where(Saved.user_id == uid)).all()
    activity = db.scalars(select(Activity).where(Activity.user_id == uid).order_by(Activity.day)).all()
    challenges = db.scalars(select(ChallengeResult).where(ChallengeResult.user_id == uid)).all()
    collections = db.scalars(select(Collection).where(Collection.user_id == uid)).all()
    notices = db.scalars(select(Notice).where(Notice.user_id == uid).order_by(Notice.created_at.desc())).all()
    completed = [r for r in learning if r.completed]
    days = {r.day for r in activity if r.seconds > 0}
    day = date.today()
    if day not in days:
        day -= timedelta(days=1)
    streak = 0
    while day in days:
        streak += 1
        day -= timedelta(days=1)
    explored = {l["style"] for l in LESSONS if any(r.lesson_id == l["id"] for r in learning)}
    badges = []
    for condition, label in [(bool(completed), "First Dance Lesson"), (bool(completed), "First Choreography"),
                             (streak >= 5, "5-Day Streak"), (len(completed) >= 10, "10 Lessons Completed"),
                             (len(explored) >= 3, "Dance Explorer"), (streak >= 7, "Consistency Champion"),
                             (any(r.lesson_id == "lesson-2" and r.completed for r in learning), "K-pop Beginner")]:
        if condition:
            badges.append(label)
    if challenges:
        badges.append("Challenge Finisher")
    return {"user": public_user(user),
            "learning": [{"lessonId": r.lesson_id, "steps": r.steps, "completed": r.completed, "updatedAt": r.updated_at.isoformat()} for r in learning],
            "favourites": [r.lesson_id for r in saved if r.kind == "favourite"],
            "later": [r.lesson_id for r in saved if r.kind == "later"],
            "activity": [{"day": r.day.isoformat(), "seconds": r.seconds} for r in activity],
            "challenges": [{"id": r.challenge_id, "period": r.period_key} for r in challenges],
            "collections": [{"id": r.id, "name": r.name, "lessons": r.lessons} for r in collections],
            "notifications": [{"id": r.id, "message": r.message, "read": r.read, "date": r.created_at.isoformat()} for r in notices],
            "stats": {"started": len(learning), "completed": len(completed), "seconds": sum(r.seconds for r in activity),
                      "streak": streak, "styles": len(explored), "xp": sum(r.xp for r in challenges), "badges": badges}}

def lesson_exists(lesson_id):
    return next((l for l in LESSONS if l["id"] == lesson_id), None)

def require_lesson(lesson_id):
    lesson = lesson_exists(lesson_id)
    if not lesson:
        raise HTTPException(404, "Tutorial not found.")
    return lesson

def require_password(password):
    if len(password) < 8 or len(password) > 128:
        raise HTTPException(422, "Password must contain 8–128 characters.")

def send_token(db, user, kind):
    token = secrets.token_urlsafe(32)
    db.add(ActionToken(token_hash=digest(token), user_id=user.id, kind=kind, expires=now()+timedelta(hours=1)))
    db.commit()
    link = f"{os.getenv('DANCERA_PUBLIC_URL', 'http://127.0.0.1:5173')}/?action={kind}&token={token}"
    host = os.getenv("SMTP_HOST")
    if host:
        msg = EmailMessage()
        msg["Subject"] = f"DANCERA {kind}"
        msg["From"] = os.getenv("SMTP_FROM", "noreply@localhost")
        msg["To"] = user.email
        msg.set_content(f"Open this link within one hour to {kind} your account: {link}")
        try:
            with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", "587")), timeout=10) as smtp:
                if os.getenv("SMTP_TLS", "1") == "1":
                    smtp.starttls()
                if os.getenv("SMTP_USER"):
                    smtp.login(os.getenv("SMTP_USER"), os.getenv("SMTP_PASSWORD", ""))
                smtp.send_message(msg)
        except (OSError, smtplib.SMTPException):
            raise HTTPException(503, "Email delivery is temporarily unavailable.")
    elif PRODUCTION:
        raise HTTPException(503, "Email delivery is not configured.")
    return link if not PRODUCTION and not host else None

class Register(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    username: str = Field(min_length=3, max_length=40, pattern=r"^[a-zA-Z0-9_]+$")
    email: str = Field(min_length=5, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    phone: str = Field(min_length=5, max_length=40)
    country: str = Field(min_length=2, max_length=80)
    password: str
    confirm: str

class Login(BaseModel):
    email: str
    password: str
    remember: bool = True

class TokenInput(BaseModel):
    token: str
    password: str = ""

class EmailInput(BaseModel):
    email: str

_attempts = defaultdict(list)
def rate_limit(request):
    key = request.client.host if request.client else "local"
    t = time.monotonic()
    _attempts[key] = [v for v in _attempts[key] if t-v < 60]
    if len(_attempts[key]) >= 30:
        raise HTTPException(429, "Too many attempts. Try again in a minute.")
    _attempts[key].append(t)

@app.get("/api/health")
def health():
    return {"service": "dancera", "status": "ok"}

@app.get("/api/catalog")
def catalog():
    return {"lessons": LESSONS, "styles": STYLES, "challenges": CHALLENGES}

@app.get("/api/session")
def session_info(request: Request, db: Session = Depends(db_session)):
    try:
        user = current_user(request, db)
    except HTTPException:
        return None
    refresh_notices(db, user)
    return snapshot(db, user)

@app.post("/api/demo")
def demo(request: Request, response: Response, db: Session = Depends(db_session)):
    key = secrets.token_hex(8)
    user = User(name="Guest Dancer", username=f"guest_{key}", email=f"{key}@guest.invalid", guest=True, verified=True,
                preferences={"experience": "Beginner", "styles": ["Hip-hop", "K-pop", "Afrobeats", "Contemporary"], "goals": ["Learn choreography"], "availability": "20–30 minutes daily", "format": "Step-by-step lessons", "onboarded": True},
                settings={"theme": "light", "reminders": True, "summaries": True, "recommendations": True})
    db.add(user)
    db.flush()
    db.add_all([Learning(user_id=user.id, lesson_id="lesson-1", steps=[1, 2], updated_at=now()),
                Learning(user_id=user.id, lesson_id="lesson-5", steps=[1, 2, 3, 4], completed=True, updated_at=now()-timedelta(days=1)),
                Learning(user_id=user.id, lesson_id="lesson-3", steps=[1, 2, 3, 4], completed=True, updated_at=now()-timedelta(days=2))])
    for offset, seconds in [(0, 720), (1, 1200), (2, 1080), (3, 900)]:
        db.add(Activity(user_id=user.id, day=date.today()-timedelta(days=offset), seconds=seconds))
    notice(db, user, "Your studio is ready. Explore a tutorial to start practising.")
    token = set_session(db, user, response, mobile=is_mobile(request))
    state = snapshot(db, user)
    return {"state": state, "token": token} if is_mobile(request) else state

@app.post("/api/register")
def register(data: Register, request: Request, response: Response, db: Session = Depends(db_session)):
    rate_limit(request)
    require_password(data.password)
    if data.password != data.confirm:
        raise HTTPException(422, "Passwords do not match.")
    email = data.email.lower().strip()
    if db.scalar(select(User).where((User.email == email) | (User.username == data.username))):
        raise HTTPException(409, "That email or username is already in use.")
    user = User(name=data.name.strip(), username=data.username, email=email, phone=data.phone, country=data.country,
                password_hash=hash_password(data.password), preferences={}, settings={"theme": "light", "reminders": True, "summaries": True, "recommendations": True})
    db.add(user)
    db.commit()
    link = send_token(db, user, "verify")
    token = set_session(db, user, response, is_mobile(request), is_mobile(request))
    return {"state": snapshot(db, user), "devLink": link, **({"token": token} if is_mobile(request) else {})}

@app.post("/api/login")
def login(data: Login, request: Request, response: Response, db: Session = Depends(db_session)):
    rate_limit(request)
    user = db.scalar(select(User).where(User.email == data.email.lower().strip()))
    if not user or not check_password(data.password, user.password_hash):
        raise HTTPException(401, "Email or password is incorrect.")
    token = set_session(db, user, response, data.remember or is_mobile(request), is_mobile(request))
    state = snapshot(db, user)
    return {"state": state, "token": token} if is_mobile(request) else state

@app.post("/api/logout")
def logout(request: Request, response: Response, db: Session = Depends(db_session)):
    token = request_token(request)
    session = db.get(LoginSession, digest(token))
    if session:
        db.delete(session)
        db.commit()
    response.delete_cookie("dancera_session", path="/")
    return {"ok": True}

@app.post("/api/forgot")
def forgot(data: EmailInput, request: Request, db: Session = Depends(db_session)):
    rate_limit(request)
    user = db.scalar(select(User).where(User.email == data.email.lower().strip(), User.guest == False))
    link = send_token(db, user, "reset") if user else None
    return {"message": "If the account exists, a reset link has been sent.", "devLink": link}

@app.post("/api/resend")
def resend(user: User = Depends(current_user), db: Session = Depends(db_session)):
    if user.guest:
        raise HTTPException(400, "Create an account first.")
    return {"devLink": send_token(db, user, "verify")}

@app.post("/api/token/{kind}")
def consume_token(kind: str, data: TokenInput, db: Session = Depends(db_session)):
    token = db.get(ActionToken, digest(data.token))
    if not token or token.kind != kind or token.expires < now():
        raise HTTPException(400, "This link is invalid or expired.")
    user = db.get(User, token.user_id)
    if kind == "verify":
        user.verified = True
    elif kind == "reset":
        require_password(data.password)
        user.password_hash = hash_password(data.password)
        for session in db.scalars(select(LoginSession).where(LoginSession.user_id == user.id)):
            db.delete(session)
    else:
        raise HTTPException(400, "Unknown link.")
    db.delete(token)
    db.commit()
    return {"ok": True}

class ProfileInput(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    username: str = Field(min_length=3, max_length=40, pattern=r"^[a-zA-Z0-9_]+$")
    phone: str = Field(default="", max_length=40)
    country: str = Field(default="", max_length=80)
    avatar: str = Field(default="", max_length=500000)

class PreferencesInput(BaseModel):
    experience: str
    styles: list[str] = Field(max_length=12)
    goals: list[str] = Field(max_length=8)
    availability: str
    format: str
    onboarded: bool = True

class SettingsInput(BaseModel):
    theme: str = "light"
    reminders: bool = True
    summaries: bool = True
    recommendations: bool = True

class SaveInput(BaseModel):
    lessonId: str
    kind: str
    saved: bool

class ProgressInput(BaseModel):
    lessonId: str
    step: int | None = None
    complete: bool = False

class ActivityInput(BaseModel):
    seconds: int = Field(ge=1, le=120)

class CollectionInput(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    lessons: list[str] = Field(default_factory=list, max_length=100)

class PasswordChange(BaseModel):
    current: str
    password: str

@app.patch("/api/profile")
def profile(data: ProfileInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    if data.avatar and not (data.avatar.startswith("data:image/jpeg;base64,") or data.avatar.startswith("data:image/png;base64,") or data.avatar.startswith("data:image/webp;base64,")):
        raise HTTPException(422, "Use a JPG, PNG or WebP image.")
    existing = db.scalar(select(User).where(User.username == data.username, User.id != user.id))
    if existing:
        raise HTTPException(409, "Username is already in use.")
    for key, value in data.model_dump().items():
        setattr(user, key, value)
    db.commit()
    return snapshot(db, user)

@app.put("/api/preferences")
def preferences(data: PreferencesInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    if data.experience not in ["Complete beginner", "Beginner", "Intermediate", "Advanced", "Professional"] or any(s not in STYLES for s in data.styles):
        raise HTTPException(422, "Invalid dance preferences.")
    if not data.styles or not data.goals:
        raise HTTPException(422, "Choose at least one style and goal.")
    user.preferences = data.model_dump()
    db.commit()
    return snapshot(db, user)

@app.put("/api/settings")
def settings(data: SettingsInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    if data.theme not in ("light", "dark"):
        raise HTTPException(422, "Invalid theme.")
    user.settings = data.model_dump()
    db.commit()
    return snapshot(db, user)

@app.post("/api/password")
def change_password(data: PasswordChange, user: User = Depends(current_user), db: Session = Depends(db_session)):
    if user.guest or not check_password(data.current, user.password_hash):
        raise HTTPException(400, "Current password is incorrect.")
    require_password(data.password)
    user.password_hash = hash_password(data.password)
    db.commit()
    return {"ok": True}

@app.delete("/api/account")
def delete_account(response: Response, user: User = Depends(current_user), db: Session = Depends(db_session)):
    videos = db.scalars(select(PracticeVideo).where(PracticeVideo.user_id == user.id)).all()
    files = [UPLOAD_DIR / v.storage_name for v in videos]
    for video in videos:
        db.delete(video)
    for model in (LoginSession, ActionToken, Learning, Saved, Collection, Activity, ChallengeResult, Notice):
        for row in db.scalars(select(model).where(model.user_id == user.id)):
            db.delete(row)
    db.delete(user)
    db.commit()
    for file in files:
        file.unlink(missing_ok=True)
    response.delete_cookie("dancera_session", path="/")
    return {"ok": True}

def video_info(video):
    return {"id": video.id, "title": video.title, "size": video.size,
            "contentType": video.content_type, "createdAt": video.created_at.isoformat(),
            "url": f"/api/practice-videos/{video.id}/stream"}

def owned_video(video_id, user, db):
    video = db.scalar(select(PracticeVideo).where(PracticeVideo.id == video_id, PracticeVideo.user_id == user.id))
    if not video:
        raise HTTPException(404, "Video not found.")
    return video

@app.get("/api/practice-videos")
def list_practice_videos(user: User = Depends(current_user), db: Session = Depends(db_session)):
    videos = db.scalars(select(PracticeVideo).where(PracticeVideo.user_id == user.id).order_by(PracticeVideo.created_at.desc())).all()
    return [video_info(v) for v in videos]

@app.post("/api/practice-videos", status_code=201)
async def upload_practice_video(request: Request, title: str = Query(min_length=1, max_length=100),
                                user: User = Depends(current_user), db: Session = Depends(db_session)):
    title = title.strip()
    if not title:
        raise HTTPException(422, "Enter a video title.")
    declared = request.headers.get("content-length")
    if declared and (not declared.isdigit() or int(declared) > MAX_VIDEO_BYTES):
        raise HTTPException(413, "Video must be 100 MB or smaller.")
    existing = db.scalars(select(PracticeVideo).where(PracticeVideo.user_id == user.id)).all()
    if len(existing) >= 20 or sum(v.size for v in existing) >= MAX_USER_VIDEO_BYTES:
        raise HTTPException(409, "Your practice video storage is full.")
    remaining = MAX_USER_VIDEO_BYTES - sum(v.size for v in existing)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    video_id = uuid.uuid4().hex
    temporary = UPLOAD_DIR / (video_id + ".part")
    final = None
    size = 0
    header = bytearray()
    try:
        with temporary.open("xb") as output:
            async for chunk in request.stream():
                size += len(chunk)
                if size > MAX_VIDEO_BYTES or size > remaining:
                    raise HTTPException(413, "Video exceeds the available storage limit.")
                if len(header) < 32:
                    header.extend(chunk[:32-len(header)])
                output.write(chunk)
        if len(header) >= 12 and header[4:12] == b"ftypqt  ":
            extension, content_type = ".mov", "video/quicktime"
        elif len(header) >= 12 and header[4:8] == b"ftyp":
            extension, content_type = ".mp4", "video/mp4"
        elif len(header) >= 4 and header[:4] == b"\x1a\x45\xdf\xa3":
            extension, content_type = ".webm", "video/webm"
        else:
            raise HTTPException(415, "Upload an MP4, MOV or WebM video.")
        storage_name = video_id + extension
        final = UPLOAD_DIR / storage_name
        temporary.replace(final)
        video = PracticeVideo(id=video_id, user_id=user.id, title=title, storage_name=storage_name,
                              content_type=content_type, size=size)
        db.add(video)
        db.commit()
        return video_info(video)
    except BaseException:
        db.rollback()
        temporary.unlink(missing_ok=True)
        if final:
            final.unlink(missing_ok=True)
        raise

@app.get("/api/practice-videos/{video_id}/stream")
def stream_practice_video(video_id: str, user: User = Depends(current_user), db: Session = Depends(db_session)):
    video = owned_video(video_id, user, db)
    file = UPLOAD_DIR / video.storage_name
    if not file.is_file():
        raise HTTPException(404, "Video file not found.")
    return FileResponse(file, media_type=video.content_type, headers={"Cache-Control": "private, no-store"})

@app.delete("/api/practice-videos/{video_id}")
def delete_practice_video(video_id: str, user: User = Depends(current_user), db: Session = Depends(db_session)):
    video = owned_video(video_id, user, db)
    file = UPLOAD_DIR / video.storage_name
    db.delete(video)
    db.commit()
    file.unlink(missing_ok=True)
    return {"ok": True}

@app.post("/api/saved")
def save(data: SaveInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    require_lesson(data.lessonId)
    if data.kind not in ("favourite", "later"):
        raise HTTPException(422, "Invalid saved list.")
    row = db.scalar(select(Saved).where(Saved.user_id == user.id, Saved.lesson_id == data.lessonId, Saved.kind == data.kind))
    if data.saved and not row:
        db.add(Saved(user_id=user.id, lesson_id=data.lessonId, kind=data.kind))
    elif not data.saved and row:
        db.delete(row)
    db.commit()
    return snapshot(db, user)

@app.post("/api/progress")
def progress(data: ProgressInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    lesson = require_lesson(data.lessonId)
    if lesson["premium"] and user.plan != "premium":
        raise HTTPException(403, "This lesson requires Premium.")
    if data.step is not None and not 1 <= data.step <= len(lesson["steps"]):
        raise HTTPException(422, "Invalid step.")
    row = db.scalar(select(Learning).where(Learning.user_id == user.id, Learning.lesson_id == data.lessonId))
    if not row:
        row = Learning(user_id=user.id, lesson_id=data.lessonId, steps=[])
        db.add(row)
    previous = bool(row.completed)
    steps = set(row.steps or [])
    if data.step:
        steps.add(data.step)
    if data.complete:
        steps = set(range(1, len(lesson["steps"])+1))
    row.steps = sorted(steps)
    row.completed = len(steps) == len(lesson["steps"])
    row.updated_at = now()
    if row.completed and not previous:
        notice(db, user, f"Lesson completed: {lesson['title']}.")
    db.commit()
    return snapshot(db, user)

@app.post("/api/activity")
def record_activity(data: ActivityInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    today = date.today()
    row = db.scalar(select(Activity).where(Activity.user_id == user.id, Activity.day == today))
    if not row:
        row = Activity(user_id=user.id, day=today, seconds=0)
        db.add(row)
    row.seconds += data.seconds
    db.commit()
    return snapshot(db, user)

class ChallengeInput(BaseModel):
    id: str

@app.post("/api/challenges/complete")
def complete_challenge(data: ChallengeInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    challenge = next((c for c in CHALLENGES if c["id"] == data.id), None)
    if not challenge:
        raise HTTPException(404, "Challenge not found.")
    if user.plan == "free" and challenge["level"] == "Advanced":
        raise HTTPException(403, "This challenge requires Premium.")
    today = date.today()
    key = today.isoformat() if challenge["period"] == "Daily" else f"{today.isocalendar().year}-W{today.isocalendar().week:02}"
    existing = db.scalar(select(ChallengeResult).where(ChallengeResult.user_id == user.id, ChallengeResult.challenge_id == data.id, ChallengeResult.period_key == key))
    if user.plan == "free" and challenge["period"] == "Daily" and not existing:
        daily_ids = [c["id"] for c in CHALLENGES if c["period"] == "Daily"]
        used = db.scalar(select(ChallengeResult).where(ChallengeResult.user_id == user.id, ChallengeResult.period_key == key, ChallengeResult.challenge_id.in_(daily_ids)))
        if used:
            raise HTTPException(403, "The Free plan includes one daily challenge per day.")
    if not existing:
        db.add(ChallengeResult(user_id=user.id, challenge_id=data.id, period_key=key, xp=challenge["xp"]))
        notice(db, user, f"Challenge completed: {challenge['title']}. +{challenge['xp']} XP.")
        db.commit()
    return snapshot(db, user)

@app.post("/api/collections")
def create_collection(data: CollectionInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    for lid in data.lessons:
        require_lesson(lid)
    db.add(Collection(user_id=user.id, name=data.name, lessons=list(dict.fromkeys(data.lessons))))
    db.commit()
    return snapshot(db, user)

@app.put("/api/collections/{collection_id}")
def update_collection(collection_id: int, data: CollectionInput, user: User = Depends(current_user), db: Session = Depends(db_session)):
    row = db.scalar(select(Collection).where(Collection.id == collection_id, Collection.user_id == user.id))
    if not row:
        raise HTTPException(404, "Collection not found.")
    for lid in data.lessons:
        require_lesson(lid)
    row.name, row.lessons = data.name, list(dict.fromkeys(data.lessons))
    db.commit()
    return snapshot(db, user)

@app.delete("/api/collections/{collection_id}")
def delete_collection(collection_id: int, user: User = Depends(current_user), db: Session = Depends(db_session)):
    row = db.scalar(select(Collection).where(Collection.id == collection_id, Collection.user_id == user.id))
    if not row:
        raise HTTPException(404, "Collection not found.")
    db.delete(row)
    db.commit()
    return snapshot(db, user)

@app.post("/api/notifications/read")
def read_notices(user: User = Depends(current_user), db: Session = Depends(db_session)):
    for row in db.scalars(select(Notice).where(Notice.user_id == user.id)):
        row.read = True
    db.commit()
    return snapshot(db, user)

@app.get("/api/notifications")
def notifications(user: User = Depends(current_user), db: Session = Depends(db_session)):
    refresh_notices(db, user)
    return snapshot(db, user)

@app.post("/api/plan")
def preview_plan(user: User = Depends(current_user), db: Session = Depends(db_session)):
    if PRODUCTION:
        raise HTTPException(403, "Plan changes require a subscription integration.")
    user.plan = "premium" if user.plan == "free" else "free"
    db.commit()
    return snapshot(db, user)

if (ROOT / "public").exists():
    app.mount("/images", StaticFiles(directory=ROOT / "public" / "images"), name="images")
    if (ROOT / "public" / "media").exists():
        app.mount("/media", StaticFiles(directory=ROOT / "public" / "media"), name="media")

@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    dist = ROOT / "dist"
    file = (dist / path).resolve()
    if file.is_file() and dist.resolve() in file.parents:
        return FileResponse(file)
    if (dist / "index.html").exists() and not path.startswith("api/"):
        return FileResponse(dist / "index.html")
    raise HTTPException(404, "Not found.")
