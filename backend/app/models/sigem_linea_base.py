import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, DateTime, ForeignKey, JSON

from app.core.database import Base


class SigemLineaBase(Base):
    """Foto de la programación física aprobada. Mientras exista, la programación no se edita
    (solo cambia con una reprogramación aprobada) y sirve para comparar en el cronograma."""
    __tablename__ = "sigem_lineas_base"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tenant_id = Column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, unique=True)
    tareas = Column(JSON, nullable=False)  # {codigo: [12 valores programados]}
    aprobado_por = Column(String(200), nullable=False)
    creado = Column(DateTime, default=lambda: datetime.now(timezone.utc))
