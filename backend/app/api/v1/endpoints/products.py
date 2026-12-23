from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query, Response, status

from app.schemas.schemas import ProductOut
from app.services.product import ProductService
from app.services.usd_auto_refresh import maybe_trigger_usd_refresh

router = APIRouter(prefix="/products", tags=["products"])


@router.get("/catalog-prices")
def catalog_prices(response: Response):
    prices, updated_at = ProductService().list_catalog_price_overrides()
    maybe_trigger_usd_refresh(reason="visit")
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return {"prices": prices, "updated_at": updated_at}


@router.get("", response_model=List[ProductOut])
def list_products(category: Optional[str] = Query(None)):
    return ProductService().list_active(category=category)


@router.get("/categories", response_model=List[str])
def list_categories():
    return ProductService().categories()


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int):
    product = ProductService().get(product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product
