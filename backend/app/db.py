from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


def normalize_url(url: str) -> str:
    """Accept the plain postgresql:// string Supabase shows and use the psycopg 3 driver."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def is_sqlite(url: str) -> bool:
    return url.startswith("sqlite")


def make_engine(url: str):
    url = normalize_url(url)
    if not (is_sqlite(url) or url.startswith("postgresql+psycopg://")):
        # Never print the URL: it contains the database password.
        raise RuntimeError(
            "DATABASE_URL must be a postgresql://... connection string (Supabase pooler) "
            "or sqlite:///...; check the value for extra text."
        )
    kwargs: dict = {}
    if is_sqlite(url):
        kwargs["connect_args"] = {"check_same_thread": False}
        if url in ("sqlite://", "sqlite:///:memory:"):
            from sqlalchemy.pool import StaticPool

            kwargs["poolclass"] = StaticPool
    else:
        # Supabase pooler: TLS required; prepared statements off so the transaction
        # pooler (port 6543) also works; pre-ping because idle pooled connections get dropped.
        kwargs["connect_args"] = {"sslmode": "require", "prepare_threshold": None}
        kwargs["pool_pre_ping"] = True
        kwargs["pool_size"] = 5
        kwargs["max_overflow"] = 5
    eng = create_engine(url, **kwargs)

    if is_sqlite(url):

        @event.listens_for(eng, "connect")
        def _fk_on(dbapi_conn, _):  # cascades need this in SQLite
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON")
            cur.close()

    return eng


engine = make_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def init_db() -> None:
    """SQLite (local/tests): create tables. Postgres (Supabase): the schema comes from
    backend/supabase/migrations/, which also sets RLS and grants, so nothing is created here."""
    if is_sqlite(str(engine.url)):
        Base.metadata.create_all(engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
