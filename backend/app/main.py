from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_redoc_html, get_swagger_ui_html
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.db.session import get_db
from app.modules.admin.dependencies import require_super_admin_docs
from app.modules.admin.router import router as admin_router
from app.modules.astrologers.router import router as astrologers_router
from app.modules.auth.router import router as auth_router
from app.modules.consultations.router import router as consultations_router
from app.modules.home.router import router as home_router
from app.modules.notifications.router import router as notifications_router
from app.modules.poojas.router import router as poojas_router
from app.modules.reviews.router import router as reviews_router
from app.modules.store.router import router as store_router
from app.modules.support.router import legal_router, support_router
from app.modules.users.router import router as users_router
from app.modules.videos.router import router as videos_router
from app.modules.wallet.router import router as wallet_router
from app.modules.webhooks.router import router as webhooks_router

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    openapi_url=None,
    docs_url=None,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)


@app.get("/health", tags=["Health"])
async def health_check(db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    await db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


# Mount module routers under /api/v1 as you build them one by one:
app.include_router(admin_router, prefix=settings.API_V1_PREFIX)
app.include_router(auth_router, prefix=settings.API_V1_PREFIX)
app.include_router(users_router, prefix=settings.API_V1_PREFIX)
app.include_router(astrologers_router, prefix=settings.API_V1_PREFIX)
app.include_router(consultations_router, prefix=settings.API_V1_PREFIX)
app.include_router(home_router, prefix=settings.API_V1_PREFIX)
app.include_router(notifications_router, prefix=settings.API_V1_PREFIX)
app.include_router(poojas_router, prefix=settings.API_V1_PREFIX)
app.include_router(reviews_router, prefix=settings.API_V1_PREFIX)
app.include_router(store_router, prefix=settings.API_V1_PREFIX)
app.include_router(support_router, prefix=settings.API_V1_PREFIX)
app.include_router(legal_router, prefix=settings.API_V1_PREFIX)
app.include_router(videos_router, prefix=settings.API_V1_PREFIX)
app.include_router(wallet_router, prefix=settings.API_V1_PREFIX)
app.include_router(webhooks_router, prefix=settings.API_V1_PREFIX)


@app.get(
    f"{settings.API_V1_PREFIX}/openapi.json",
    include_in_schema=False,
    dependencies=[Depends(require_super_admin_docs)],
)
async def custom_openapi() -> JSONResponse:
    return JSONResponse(app.openapi())


@app.get("/docs", include_in_schema=False, dependencies=[Depends(require_super_admin_docs)])
async def custom_swagger_ui():
    return get_swagger_ui_html(
        openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
        title=f"{settings.APP_NAME} - Swagger UI",
    )


@app.get("/redoc", include_in_schema=False, dependencies=[Depends(require_super_admin_docs)])
async def custom_redoc():
    return get_redoc_html(
        openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
        title=f"{settings.APP_NAME} - ReDoc",
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=settings.BACKEND_PORT,
        reload=settings.DEBUG,
    )
