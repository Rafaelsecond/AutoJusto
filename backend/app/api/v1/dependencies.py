"""Injeção de dependências FastAPI para os serviços da v1."""

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.database import get_db
from app.domain.pricing import PricingStrategy
from app.integrations.fipe_client import FipeClient
from app.integrations.gemini_client import GeminiDossierClient
from app.services.dossier_service import DossierService
from app.services.evaluation_service import EvaluationService
from app.services.fipe_service import FipeService


def get_app_settings(request: Request) -> Settings:
    """Obtém instância de Settings vinculada ao aplicativo."""
    return request.app.state.settings


def get_fipe_service(
    request: Request,
    db: Session = Depends(get_db),
) -> FipeService:
    """Instancia FipeService com sessão ORM por requisição e cliente compartilhado."""
    settings: Settings = request.app.state.settings
    fipe_client: FipeClient = request.app.state.fipe_client
    return FipeService(
        db=db,
        fipe_client=fipe_client,
        catalog_ttl_days=settings.fipe_catalog_ttl_days,
        price_ttl_hours=settings.fipe_price_ttl_hours,
    )


def get_evaluation_service(
    request: Request,
    db: Session = Depends(get_db),
    fipe_service: FipeService = Depends(get_fipe_service),
) -> EvaluationService:
    """Instancia EvaluationService com a estratégia de precificação configurada."""
    pricing_engine: PricingStrategy = request.app.state.pricing_engine
    return EvaluationService(
        db=db,
        fipe_service=fipe_service,
        pricing_engine=pricing_engine,
    )


def get_dossier_service(
    request: Request,
    db: Session = Depends(get_db),
    fipe_service: FipeService = Depends(get_fipe_service),
) -> DossierService:
    """Instancia DossierService com validação FIPE, cliente Gemini e cache de 30 dias."""
    settings: Settings = request.app.state.settings
    gemini_client: GeminiDossierClient = request.app.state.gemini_client
    return DossierService(
        db=db,
        fipe_service=fipe_service,
        gemini_client=gemini_client,
        prompt_version=settings.dossier_prompt_version,
        cache_ttl_days=settings.dossier_cache_ttl_days,
    )
