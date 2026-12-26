"""Rota de avaliação completa — Velocidade 1 (POST /api/v1/evaluations)."""

from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_evaluation_service
from app.schemas.evaluation import EvaluationRequest, EvaluationResponse
from app.services.evaluation_service import EvaluationService

router = APIRouter(tags=["Evaluations"])


@router.post("/evaluations", response_model=EvaluationResponse)
async def create_evaluation(
    payload: EvaluationRequest,
    evaluation_service: EvaluationService = Depends(get_evaluation_service),
) -> EvaluationResponse:
    """Executa avaliação determinística completa (FIPE + Faixa Justa + Custos + Links)."""
    return await evaluation_service.evaluate(payload)
