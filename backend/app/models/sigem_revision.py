import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text

from app.core.database import Base


class SigemRevision(Base):
    """Avance enviado por el responsable, que cuenta en el tablero solo cuando su director lo aprueba."""
    __tablename__ = "sigem_revisiones"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tenant_id = Column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    tarea_codigo = Column(String(80), nullable=False)
    mes = Column(Integer, nullable=False)
    porcentaje = Column(Float, nullable=False)
    porcentaje_anterior = Column(Float, nullable=False)
    estado = Column(String(12), nullable=False, default="pendiente", index=True)  # pendiente | aprobado | rechazado
    observacion = Column(Text, nullable=True)
    registrado_por_id = Column(String(36), nullable=False)
    registrado_por = Column(String(200), nullable=False)
    creado = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    revisado_por = Column(String(200), nullable=True)
    revisado = Column(DateTime, nullable=True)
