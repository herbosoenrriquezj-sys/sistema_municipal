import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, JSON

from app.core.database import Base


class SigemReprogramacion(Base):
    """Explicación de un atraso y pedido de mover lo pendiente de una tarea a otros meses.

    Al aprobarse se guarda la programación anterior, para que el cambio quede documentado.
    """
    __tablename__ = "sigem_reprogramaciones"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tenant_id = Column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    tarea_codigo = Column(String(80), nullable=False)
    causa = Column(String(60), nullable=False)
    justificacion = Column(Text, nullable=False)
    medida = Column(Text, nullable=False)
    atraso = Column(Float, nullable=False)  # puntos porcentuales de atraso al pedirlo
    desde = Column(Integer, nullable=False)
    hasta = Column(Integer, nullable=False)
    mes_fin_anterior = Column(Integer, nullable=False)
    programado_anterior = Column(JSON, nullable=True)  # se llena al aprobar
    estado = Column(String(12), nullable=False, default="pendiente", index=True)  # pendiente | aprobado | rechazado
    observacion = Column(Text, nullable=True)
    solicitado_por_id = Column(String(36), nullable=False)
    solicitado_por = Column(String(200), nullable=False)
    creado = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    revisado_por = Column(String(200), nullable=True)
    revisado = Column(DateTime, nullable=True)
