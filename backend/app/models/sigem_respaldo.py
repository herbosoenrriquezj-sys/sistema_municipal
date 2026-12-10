import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, LargeBinary
from sqlalchemy.orm import deferred

from app.core.database import Base


class SigemRespaldo(Base):
    """Foto o documento que respalda el avance registrado en una tarea.

    El archivo se guarda en la base de datos porque el disco de Render se borra en cada despliegue.
    """
    __tablename__ = "sigem_respaldos"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tenant_id = Column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    tarea_codigo = Column(String(80), nullable=False)
    mes = Column(Integer, nullable=False)
    nombre = Column(String(200), nullable=False)
    tipo = Column(String(50), nullable=False)
    tamano = Column(Integer, nullable=False)
    latitud = Column(Float, nullable=True)
    longitud = Column(Float, nullable=True)
    subido_por_id = Column(String(36), nullable=False)
    subido_por = Column(String(200), nullable=False)
    creado = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    contenido = deferred(Column(LargeBinary, nullable=False))  # solo se lee al abrir el archivo
