"""Rotas de catálogo e cotação da Tabela FIPE (GET /api/v1/fipe/*)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query

from app.api.v1.dependencies import get_fipe_service
from app.schemas.common import VehicleType
from app.schemas.fipe import FipeCatalogResponse, FipePriceResponse
from app.services.fipe_service import FipeService

router = APIRouter(prefix="/fipe", tags=["FIPE"])

FipeCodePath = Annotated[
    str,
    Path(
        pattern=r"^[A-Za-z0-9_-]{1,20}$",
        description="Código oficial da Tabela FIPE (somente alfanuméricos, hífen e underscore).",
    ),
]

VehicleTypeQuery = Annotated[
    VehicleType,
    Query(description="Categoria do veículo na Tabela FIPE: 'cars' (padrão) ou 'motorcycles'."),
]


@router.get("/brands", response_model=FipeCatalogResponse)
async def list_brands(
    vehicle_type: VehicleTypeQuery = VehicleType.CARS,
    fipe_service: FipeService = Depends(get_fipe_service),
) -> FipeCatalogResponse:
    """Retorna todas as marcas disponíveis na Tabela FIPE para carros ou motos."""
    return await fipe_service.get_brands(vehicle_type=vehicle_type)


@router.get("/brands/{brand_code}/models", response_model=FipeCatalogResponse)
async def list_models(
    brand_code: FipeCodePath,
    vehicle_type: VehicleTypeQuery = VehicleType.CARS,
    fipe_service: FipeService = Depends(get_fipe_service),
) -> FipeCatalogResponse:
    """Retorna os modelos disponíveis para a marca informada."""
    return await fipe_service.get_models(brand_code, vehicle_type=vehicle_type)


@router.get("/brands/{brand_code}/models/{model_code}/years", response_model=FipeCatalogResponse)
async def list_years(
    brand_code: FipeCodePath,
    model_code: FipeCodePath,
    vehicle_type: VehicleTypeQuery = VehicleType.CARS,
    fipe_service: FipeService = Depends(get_fipe_service),
) -> FipeCatalogResponse:
    """Retorna os anos/combustíveis disponíveis para marca e modelo informados."""
    return await fipe_service.get_years(brand_code, model_code, vehicle_type=vehicle_type)


@router.get(
    "/brands/{brand_code}/models/{model_code}/years/{year_code}",
    response_model=FipePriceResponse,
)
async def get_vehicle_price(
    brand_code: FipeCodePath,
    model_code: FipeCodePath,
    year_code: FipeCodePath,
    vehicle_type: VehicleTypeQuery = VehicleType.CARS,
    fipe_service: FipeService = Depends(get_fipe_service),
) -> FipePriceResponse:
    """Retorna a cotação FIPE detalhada e a tendência recente de preços."""
    return await fipe_service.get_price(
        brand_code,
        model_code,
        year_code,
        vehicle_type=vehicle_type,
    )
