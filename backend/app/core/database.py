import time

from sqlalchemy import create_engine, event, exc, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base
from app.core.config import settings

database_url = settings.DATABASE_URL
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

connect_args = {}
if database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    database_url,
    connect_args=connect_args,
    pool_recycle=300,  # Neon cierra conexiones inactivas
)


@event.listens_for(engine, "checkin")
def _anotar_uso(_conexion, registro):
    registro.info["usada"] = time.monotonic()


@event.listens_for(engine, "checkout")
def _revisar_conexion(conexion, registro, _proxy):
    """Comprueba la conexión solo si estuvo quieta más de un minuto. Hacerlo siempre cuesta un viaje extra por pedido."""
    if time.monotonic() - registro.info.get("usada", time.monotonic()) < 60:
        return
    try:
        cursor = conexion.cursor()
        cursor.execute("SELECT 1")
        cursor.close()
        conexion.rollback()
    except Exception:
        raise exc.DisconnectionError()  # SQLAlchemy abre una conexión nueva


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_columns() -> None:
    """Migración liviana: agrega columnas nuevas (nullable) a tablas ya existentes sin Alembic."""
    insp = inspect(engine)
    existing_tables = set(insp.get_table_names())
    with engine.begin() as conn:
        for table in Base.metadata.sorted_tables:
            if table.name not in existing_tables:
                continue
            present = {c["name"] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name in present:
                    continue
                ctype = col.type.compile(dialect=engine.dialect)
                conn.execute(text(f'ALTER TABLE {table.name} ADD COLUMN {col.name} {ctype}'))
