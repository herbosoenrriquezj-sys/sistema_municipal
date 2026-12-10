"""Programación física del proyecto: actividades, tareas, pesos, meses y línea base."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.api.routes.sigem import (
    _proyecto_visible, _puede_aprobar, _puede_registrar, _recontar_programadas, _recontar_tareas,
)
from app.models.project import Project
from app.models.sigem_linea_base import SigemLineaBase
from app.models.sigem_reprogramacion import SigemReprogramacion
from app.models.sigem_respaldo import SigemRespaldo
from app.models.sigem_revision import SigemRevision
from app.models.sigem_tarea import SigemTarea
from app.models.user import User
from app.services.sigem_bitacora import registrar

router = APIRouter(prefix="/sigem", tags=["SIGEM · Programación de proyectos"])


class TareaIn(BaseModel):
    codigo: Optional[str] = None  # vacío = tarea nueva
    nombre: str = Field(min_length=1, max_length=255)
    mes_inicio: int = Field(ge=1, le=12)
    mes_fin: int = Field(ge=1, le=12)
    ponderacion: float = Field(gt=0, le=100)


class ActividadIn(BaseModel):
    codigo: Optional[str] = None
    nombre: str = Field(min_length=1, max_length=200)
    tareas: List[TareaIn] = Field(min_length=1, max_length=40)


class ProgramacionIn(BaseModel):
    actividades: List[ActividadIn] = Field(min_length=1, max_length=20)


def _linea_base(db: Session, p: Project) -> Optional[SigemLineaBase]:
    return db.query(SigemLineaBase).filter(SigemLineaBase.project_id == p.id).first()


def _puede_programar(user: User, p: Project) -> bool:
    return _puede_registrar(user, p) or _puede_aprobar(user, p)


def _reparto(inicio: int, fin: int) -> list:
    """100 % repartido en partes iguales entre los meses de inicio y fin."""
    n = fin - inicio + 1
    parte = round(100 / n, 2)
    v = [parte if inicio <= i + 1 <= fin else 0 for i in range(12)]
    v[fin - 1] = round(100 - parte * (n - 1), 2)
    return v


@router.get("/proyectos/{project_id}/programacion")
def ver_programacion(project_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = _proyecto_visible(db, user, project_id)
    lb = _linea_base(db, p)
    return {
        "linea_base": {"aprobado_por": lb.aprobado_por, "creado": lb.creado.isoformat() + "Z", "tareas": lb.tareas} if lb else None,
        "puede_programar": _puede_programar(user, p) and not lb,
        "puede_aprobar": _puede_aprobar(user, p),
        "puede_reabrir": bool(lb) and user.role == "admin",
    }


@router.put("/proyectos/{project_id}/programacion")
def guardar_programacion(
    project_id: str, data: ProgramacionIn,
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    p = _proyecto_visible(db, user, project_id)
    if not _puede_programar(user, p):
        raise HTTPException(status_code=403, detail="No tiene permiso para programar este proyecto.")
    if _linea_base(db, p):
        raise HTTPException(status_code=409, detail="La programación ya fue aprobada. Para cambiar fechas pida una reprogramación.")

    nuevas = [t for a in data.actividades for t in a.tareas]
    total = sum(t.ponderacion for t in nuevas)
    if abs(total - 100) > 0.5:
        raise HTTPException(status_code=422, detail=f"Los pesos de las tareas deben sumar 100 %. Ahora suman {total:g} %.")
    for t in nuevas:
        if t.mes_fin < t.mes_inicio:
            raise HTTPException(status_code=422, detail=f"En «{t.nombre}» el mes final es anterior al inicial.")

    actuales = {t.codigo: t for t in db.query(SigemTarea).filter(SigemTarea.project_id == p.id).all()}
    enviados = [t.codigo for t in nuevas if t.codigo]
    if len(enviados) != len(set(enviados)) or any(c not in actuales for c in enviados):
        raise HTTPException(status_code=409, detail="La programación cambió mientras la editaba. Actualice la página.")

    # No se puede quitar una tarea que ya tiene avance, archivos o pedidos: se perdería información
    usados = set()
    for modelo in (SigemRevision, SigemRespaldo, SigemReprogramacion):
        usados |= {c for (c,) in db.query(modelo.tarea_codigo).filter(modelo.project_id == p.id).all()}
    for codigo, t in actuales.items():
        if codigo not in enviados and (sum(t.ejecutado) > 0 or codigo in usados):
            raise HTTPException(status_code=422, detail=f"No se puede quitar «{t.nombre}» porque ya tiene avance o documentos registrados.")

    base = p.codigo_sigep or p.code
    grupos = {t.grupo_codigo for t in actuales.values()}
    ocupados = set(actuales) | usados  # un código usado no se repite, para no heredar archivos viejos

    def libre(prefijo: str, existentes: set) -> str:
        n = 1
        while f"{prefijo}.{n:02d}" in existentes:
            n += 1
        codigo = f"{prefijo}.{n:02d}"
        existentes.add(codigo)
        return codigo

    gastados = grupos | {c.rsplit(".", 1)[0] for c in ocupados}
    for a in data.actividades:
        grupo = a.codigo if a.codigo in grupos else libre(base, gastados)
        for t in a.tareas:
            fila = actuales.get(t.codigo) if t.codigo else None
            if fila is None:
                fila = SigemTarea(
                    tenant_id=p.tenant_id, project_id=p.id, codigo=libre(grupo, ocupados), grupo_codigo=grupo,
                    programado=_reparto(t.mes_inicio, t.mes_fin), ejecutado=[0] * 12,
                )
                db.add(fila)
            elif (fila.mes_inicio, fila.mes_fin) != (t.mes_inicio, t.mes_fin):
                fila.programado = _reparto(t.mes_inicio, t.mes_fin)
            fila.grupo_nombre = a.nombre.strip()
            fila.nombre = t.nombre.strip()
            fila.mes_inicio, fila.mes_fin = t.mes_inicio, t.mes_fin
            fila.ponderacion = round(t.ponderacion, 2)
    for codigo, t in actuales.items():
        if codigo not in enviados:
            db.delete(t)

    db.flush()
    _recontar_programadas(db, p)
    db.flush()
    _recontar_tareas(db, p)
    registrar(db, user, "Cambió la programación", f"{p.name} · {len(nuevas)} tareas")
    db.commit()
    return {"tareas": len(nuevas)}


@router.post("/proyectos/{project_id}/linea-base", status_code=201)
def aprobar_linea_base(project_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = _proyecto_visible(db, user, project_id)
    if not _puede_aprobar(user, p):
        raise HTTPException(status_code=403, detail="Solo el director o el administrador aprueban la programación.")
    if _linea_base(db, p):
        raise HTTPException(status_code=409, detail="La programación ya está aprobada.")
    tareas = db.query(SigemTarea).filter(SigemTarea.project_id == p.id).all()
    if not tareas:
        raise HTTPException(status_code=422, detail="El proyecto todavía no tiene tareas programadas.")
    db.add(SigemLineaBase(
        tenant_id=p.tenant_id, project_id=p.id, aprobado_por=user.full_name,
        tareas={t.codigo: list(t.programado) for t in tareas},
    ))
    registrar(db, user, "Aprobó la línea base", p.name)
    db.commit()
    return {"ok": True}


@router.delete("/proyectos/{project_id}/linea-base", status_code=204)
def reabrir_programacion(project_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = _proyecto_visible(db, user, project_id)
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Solo el administrador puede reabrir una programación aprobada.")
    db.query(SigemLineaBase).filter(SigemLineaBase.project_id == p.id).delete()
    registrar(db, user, "Reabrió la programación", p.name)
    db.commit()
    return Response(status_code=204)
