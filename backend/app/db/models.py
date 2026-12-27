"""Modelos ORM SQLAlchemy 2 — exclusivamente cache e telemetria anônima (zero PII)."""

from datetime import UTC, datetime

from sqlalchemy import DateTime, Float, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


def utcnow() -> datetime:
    """Retorna timestamp atual em UTC timezone-aware."""
    return datetime.now(UTC)


class FipeCache(Base):
    """Cache read-through para catálogo e cotações FIPE (com suporte a stale-while-error)."""

    __tablename__ = "fipe_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cache_key: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    source: Mapped[str] = mapped_column(String(40), nullable=False)
    reference_month: Mapped[str | None] = mapped_column(String(60), nullable=True)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )


class AiDossierCache(Base):
    """Cache de 30 dias do Dossiê Inteligente por modelo/ano/combustível/versão de prompt."""

    __tablename__ = "ai_dossier_cache"
    __table_args__ = (
        UniqueConstraint(
            "fipe_code",
            "model_year",
            "fuel",
            "prompt_version",
            name="uq_ai_dossier_cache_key",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    fipe_code: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    model_year: Mapped[int] = mapped_column(Integer, nullable=False)
    fuel: Mapped[str] = mapped_column(String(40), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(20), nullable=False)
    model_used: Mapped[str] = mapped_column(String(60), nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )


class AnonymousEvaluation(Base):
    """Telemetria 100% anônima das avaliações para futura calibragem (zero PII/IP/placa)."""

    __tablename__ = "anonymous_evaluations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True, nullable=False
    )
    vehicle_type: Mapped[str] = mapped_column(String(20), nullable=False, default="cars")
    fipe_code: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    brand_name: Mapped[str] = mapped_column(String(80), nullable=False)
    model_name: Mapped[str] = mapped_column(String(140), nullable=False)
    model_year: Mapped[int] = mapped_column(Integer, nullable=False)
    fuel: Mapped[str] = mapped_column(String(40), nullable=False)
    uf: Mapped[str] = mapped_column(String(2), index=True, nullable=False)
    fipe_price_brl: Mapped[float] = mapped_column(Float, nullable=False)
    asking_price_brl: Mapped[float | None] = mapped_column(Float, nullable=True)
    mileage_km: Mapped[int] = mapped_column(Integer, nullable=False)
    condition: Mapped[str] = mapped_column(String(30), nullable=False)
    inspection_status: Mapped[str] = mapped_column(String(40), nullable=False)
    inspection_flags_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    fair_min_brl: Mapped[float] = mapped_column(Float, nullable=False)
    fair_ideal_brl: Mapped[float] = mapped_column(Float, nullable=False)
    fair_max_brl: Mapped[float] = mapped_column(Float, nullable=False)
    verdict: Mapped[str | None] = mapped_column(String(40), nullable=True)
    engine_version: Mapped[str] = mapped_column(String(40), nullable=False)
