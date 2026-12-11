from contextlib import asynccontextmanager
from pathlib import Path
import sys
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.core.database import engine, Base, SessionLocal, ensure_columns
import app.models  # Carga todos los modelos para SQLAlchemy
from app.models.tenant import Tenant


def ensure_seeded() -> None:
    """Si la base de datos está vacía (ej. primer despliegue en la nube), inserta datos semilla."""
    mode = (settings.SEED_MODE or "demo").strip().lower()
    if mode == "none":
        return
    db = SessionLocal()
    try:
        if mode == "clean":
            has_tenant = db.query(Tenant.id).first() is not None
        else:
            has_tenant = db.query(Tenant.id).filter(Tenant.code == "MUN-YAMPARAEZ").first() is not None
    finally:
        db.close()

    if has_tenant:
        return

    backend_dir = str(Path(__file__).resolve().parents[1])
    if backend_dir not in sys.path:
        sys.path.insert(0, backend_dir)
    from seed_data import seed_sigem, seed_clean

    seed_clean() if mode == "clean" else seed_sigem()


def resolve_frontend_dist() -> Path | None:
    """Localiza la carpeta compilada del frontend React (dist) si existe."""
    candidates = []
    if settings.FRONTEND_DIST_DIR:
        candidates.append(Path(settings.FRONTEND_DIST_DIR))

    # 1) backend/app/main.py -> parents[2] es la raíz del repo -> frontend/dist
    candidates.append(Path(__file__).resolve().parents[2] / "frontend" / "dist")
    # 2) Contenedor Docker -> parents[1] es /app -> /app/frontend_dist
    candidates.append(Path(__file__).resolve().parents[1] / "frontend_dist")

    for path in candidates:
        if path.is_dir() and (path / "index.html").is_file():
            return path.resolve()
    return None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_columns()
    if settings.AUTO_SEED:
        ensure_seeded()
        if (settings.SEED_MODE or "demo").strip().lower() == "demo":
            from app.services.sigem_poa import sembrar_tareas_demo
            db = SessionLocal()
            try:
                sembrar_tareas_demo(db)
            finally:
                db.close()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="API REST para Programación, Seguimiento Físico y Articulación Estratégica Municipal (SGP SaaS)",
    version="1.0.0",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

# Configurar CORS para permitir comunicación con el Frontend React
cors_kwargs = {
    "allow_origins": settings.BACKEND_CORS_ORIGINS,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.CORS_ALLOW_ALL:
    cors_kwargs["allow_origin_regex"] = r"https?://.*"

app.add_middleware(CORSMiddleware, **cors_kwargs)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Incluir Rutas de la API
from app.api.routes import auth, strategic, projects, tracking, dashboard, transparency, users, sigem, sigem_programacion, sigem_objetivos, sigem_ajustes, sigem_mapa

app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(strategic.router, prefix=settings.API_V1_STR)
app.include_router(projects.router, prefix=settings.API_V1_STR)
app.include_router(tracking.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(transparency.router, prefix=settings.API_V1_STR)
app.include_router(users.router, prefix=settings.API_V1_STR)
app.include_router(sigem.router, prefix=settings.API_V1_STR)
app.include_router(sigem_programacion.router, prefix=settings.API_V1_STR)
app.include_router(sigem_objetivos.router, prefix=settings.API_V1_STR)
app.include_router(sigem_ajustes.router, prefix=settings.API_V1_STR)
app.include_router(sigem_mapa.router, prefix=settings.API_V1_STR)


@app.get("/health", include_in_schema=False)
def health_check():
    return {"status": "ok", "sistema": settings.PROJECT_NAME}


FRONTEND_DIST = resolve_frontend_dist()

if FRONTEND_DIST is not None:
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

    @app.get("/", include_in_schema=False)
    def serve_spa_root():
        return FileResponse(str(FRONTEND_DIST / "index.html"))

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa_fallback(full_path: str):
        if full_path.startswith("api/") or full_path == "api":
            raise HTTPException(status_code=404, detail="Endpoint no encontrado")

        candidate = (FRONTEND_DIST / full_path).resolve()
        if candidate.is_relative_to(FRONTEND_DIST) and candidate.is_file():
            return FileResponse(str(candidate))

        return FileResponse(str(FRONTEND_DIST / "index.html"))
else:
    @app.get("/")
    def root():
        return {
            "sistema": settings.PROJECT_NAME,
            "status": "online",
            "docs": f"{settings.API_V1_STR}/docs",
        }
