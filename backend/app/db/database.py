"""Configuração de engine, sessão e inicialização do banco SQLAlchemy 2."""

from collections.abc import Generator
from pathlib import Path
from typing import Any

from fastapi import Request
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool


class Base(DeclarativeBase):
    """Base declarativa para os modelos ORM do AutoJusto."""


def _ensure_sqlite_directory(database_url: str) -> None:
    """Cria automaticamente o diretório pai do arquivo SQLite quando aplicável."""
    url = make_url(database_url)
    if not url.drivername.startswith("sqlite"):
        return

    database_path = url.database
    if not database_path or database_path == ":memory:":
        return

    db_file = Path(database_path)
    if not db_file.is_absolute():
        db_file = Path.cwd() / db_file
    db_file.parent.mkdir(parents=True, exist_ok=True)


def create_db_engine(database_url: str) -> Engine:
    """Cria o Engine SQLAlchemy 2 com ajustes adequados para SQLite ou PostgreSQL."""
    _ensure_sqlite_directory(database_url)
    url = make_url(database_url)

    engine_kwargs: dict[str, Any] = {"future": True}
    if url.drivername.startswith("sqlite"):
        engine_kwargs["connect_args"] = {"check_same_thread": False}
        # SQLite em memória exige StaticPool para persistir tabelas entre sessões.
        if url.database in (None, "", ":memory:"):
            engine_kwargs["poolclass"] = StaticPool

    return create_engine(database_url, **engine_kwargs)


def create_session_factory(engine: Engine) -> sessionmaker[Session]:
    """Cria fábrica de sessões ORM vinculada ao engine fornecido."""
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def _run_sqlite_micro_migrations(engine: Engine) -> None:
    """Aplica micro-migrações idempotentes em bancos SQLite pré-existentes."""
    if not engine.dialect.name.startswith("sqlite"):
        return

    with engine.begin() as conn:
        columns = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(anonymous_evaluations)")).fetchall()
        }
        if columns and "vehicle_type" not in columns:
            conn.execute(
                text(
                    "ALTER TABLE anonymous_evaluations "
                    "ADD COLUMN vehicle_type VARCHAR(20) NOT NULL DEFAULT 'cars'"
                )
            )


def init_db(engine: Engine) -> None:
    """Garante a criação das tabelas declaradas e micro-migrações idempotentes no banco."""
    # Import local evita dependência circular mantendo modelos registrados em Base.metadata.
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _run_sqlite_micro_migrations(engine)


def get_db(request: Request) -> Generator[Session]:
    """Dependency FastAPI que fornece uma sessão isolada por requisição."""
    session_factory: sessionmaker[Session] = request.app.state.session_factory
    session = session_factory()
    try:
        yield session
    finally:
        session.close()
