"""Rota do Dossiê Inteligente IA — Velocidade 2 (POST /api/v1/dossier)."""

from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_dossier_service
from app.schemas.dossier import DossierRequest, DossierResponse
from app.services.dossier_service import DossierService

router = APIRouter(tags=["AI Dossier"])


@router.post("/dossier", response_model=DossierResponse)
async def generate_dossier(
    payload: DossierRequest,
    dossier_service: DossierService = Depends(get_dossier_service),
) -> DossierResponse:
    """Retorna dossiê qualitativo do veículo (cache 30d ou geração IA com degradação graciosa)."""
    return await dossier_service.get_or_generate(payload)
