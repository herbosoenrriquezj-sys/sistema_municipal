import uuid
from sqlalchemy import Column, String, Integer, Numeric, ForeignKey, JSON, UniqueConstraint
from app.core.database import Base


class SigemTarea(Base):
    """Tarea de la programación física (SGP P-2A): % programado y ejecutado por mes."""
    __tablename__ = "sigem_tareas"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tenant_id = Column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    grupo_codigo = Column(String(70), nullable=False)
    grupo_nombre = Column(String(200), nullable=False)
    codigo = Column(String(80), nullable=False)
    nombre = Column(String(255), nullable=False)
    mes_inicio = Column(Integer, nullable=False)
    mes_fin = Column(Integer, nullable=False)
    ponderacion = Column(Numeric(5, 2), nullable=False)
    programado = Column(JSON, nullable=False)  # 12 valores (% de la tarea por mes)
    ejecutado = Column(JSON, nullable=False)   # 12 valores

    __table_args__ = (UniqueConstraint("project_id", "codigo", name="uq_sigem_tarea_codigo"),)
