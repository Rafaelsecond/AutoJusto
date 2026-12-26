"""Rota de verificação de saúde da API (GET /api/v1/health)."""

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_app_settings
from app.core.config import Settings
from app.db.database import get_db
from app.schemas.common import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> HealthResponse:
    """Verifica conectividade com o banco e informa se a camada de IA está ativa."""
    database_status = "ok"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        database_status = "error"

    return HealthResponse(
        status="ok" if database_status == "ok" else "degraded",
        version=settings.app_version,
        database=database_status,
        ai_enabled=settings.is_ai_enabled,
    )
