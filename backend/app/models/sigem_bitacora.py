import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, DateTime, ForeignKey, Text

from app.core.database import Base


class SigemBitacora(Base):
    """Quién cambió qué y cuándo. Solo se agregan filas: el sistema no permite editarlas ni borrarlas."""
    __tablename__ = "sigem_bitacora"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tenant_id = Column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    usuario_id = Column(String(36), nullable=True)
    usuario = Column(String(200), nullable=False)  # se guarda el nombre tal como era en ese momento
    rol = Column(String(40), nullable=False)
    accion = Column(String(80), nullable=False)
    detalle = Column(Text, nullable=False, default="")
    creado = Column(DateTime, nullable=False, index=True, default=lambda: datetime.now(timezone.utc))
