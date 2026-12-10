"""Programación física (P-2A) y datos de ejemplo."""
import random

from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.sigem_tarea import SigemTarea
from app.models.tenant import Tenant

# (grupo, nombre del grupo, [(subcódigo, tarea, mes inicio, mes fin, ponderación)])
PLANTILLA = [
    ("01", "Planificación del servicio", [("01", "Requerimiento y certificación presupuestaria", 1, 2, 14.3)]),
    ("02", "Adquisición de bienes y servicios", [("01", "Proceso de contratación", 3, 3, 7.1),
                                                 ("02", "Recepción de bienes y servicios", 4, 5, 14.3)]),
    ("03", "Prestación del servicio", [("01", "Atención primer semestre", 4, 7, 28.6),
                                       ("02", "Atención segundo semestre", 8, 11, 28.6)]),
    ("04", "Informe y cierre", [("01", "Informe de resultados", 12, 12, 7.1)]),
]


def _tareas_de(p: Project, cumplimiento: float, rng: random.Random):
    base = p.codigo_sigep or p.code
    for g, g_nombre, tareas in PLANTILLA:
        for sub, nombre, ini, fin, pond in tareas:
            meses = fin - ini + 1
            prog = [round(100 / meses) if ini <= i + 1 <= fin else 0 for i in range(12)]
            total = min(100.0, max(0.0, cumplimiento * 100 + rng.uniform(-8, 8)))
            ejec = [0] * 12
            # Si hay atraso, parte del trabajo se ejecuta el mes siguiente
            extra = 1 if total < 85 and fin < 12 else 0
            parte = round(total / (meses + extra))
            for i in range(ini - 1, fin + extra):
                ejec[i] = parte
            yield SigemTarea(
                tenant_id=p.tenant_id, project_id=p.id,
                grupo_codigo=f"{base}.{g}", grupo_nombre=g_nombre, codigo=f"{base}.{g}.{sub}", nombre=nombre,
                mes_inicio=ini, mes_fin=fin, ponderacion=pond, programado=prog, ejecutado=ejec,
            )


def sembrar_tareas_demo(db: Session) -> int:
    """Solo para el municipio de ejemplo y solo si todavía no tiene tareas."""
    t = db.query(Tenant).filter(Tenant.code == "MUN-YAMPARAEZ").first()
    if not t or db.query(SigemTarea.id).filter(SigemTarea.tenant_id == t.id).first():
        return 0
    rng = random.Random(2025)
    nuevas = []
    for p in db.query(Project).filter(Project.tenant_id == t.id).order_by(Project.codigo_sigep).all():
        prog = int(p.tareas_programadas or 0)
        cumplimiento = (int(p.tareas_ejecutadas or 0) / prog) if prog else 0
        nuevas.extend(_tareas_de(p, cumplimiento, rng))
    db.add_all(nuevas)
    db.commit()
    return len(nuevas)
