"""Objetivos estratégicos e indicadores del municipio."""
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_roles
from app.core.config import settings
from app.models.project import Project
from app.models.strategic import Indicator, StrategicArea, StrategicObjective
from app.models.user import User
from app.services.sigem_bitacora import registrar
from app.services import sigem_metrics as m

router = APIRouter(prefix="/sigem", tags=["SIGEM · Objetivos e indicadores"])
solo_admin = require_roles(["admin"])


class ObjetivoIn(BaseModel):
    area_id: str
    descripcion: str = Field(min_length=5, max_length=1000)


class IndicadorIn(BaseModel):
    nombre: str = Field(min_length=3, max_length=200)
    unidad: str = Field(min_length=1, max_length=50)
    linea_base: float = Field(ge=-1e9, le=1e9)
    meta: float = Field(ge=-1e9, le=1e9)
    tipo: Literal["manual", "proyectos"]
    actual: Optional[float] = Field(None, ge=-1e9, le=1e9)
    fuente: Optional[str] = Field(None, max_length=255)
    proyecto_ids: List[str] = Field(default_factory=list, max_length=300)


def _avance_proyectos(proyectos: list) -> Optional[float]:
    """% de tareas concluidas de los proyectos vinculados, pesando más los de mayor presupuesto."""
    con_tareas = [p for p in proyectos if p.tareas_programadas]
    if not con_tareas:
        return None
    pesos = [float(p.presupuesto_vigente or 0) for p in con_tareas]
    if not sum(pesos):
        pesos = [1.0] * len(con_tareas)
    hechas = sum(w * min(1.0, (p.tareas_ejecutadas or 0) / p.tareas_programadas) for p, w in zip(con_tareas, pesos))
    return hechas / sum(pesos) * 100


def _indicador_json(i: Indicator, proyectos: list) -> dict:
    base, meta = float(i.baseline_value), float(i.target_value)
    manual = i.calculation_type == "manual_evidence"
    avance = actual = None
    if manual:
        if i.current_value is not None:
            actual = float(i.current_value)
            # Sirve igual si la meta es subir (cobertura) o bajar (mortalidad)
            avance = (actual - base) / (meta - base) * 100 if meta != base else (100.0 if actual == meta else 0.0)
    else:
        avance = _avance_proyectos(proyectos)
        if avance is not None:
            actual = base + (meta - base) * avance / 100
    if avance is not None:
        avance = round(max(0.0, avance), 1)
    return {
        "id": i.id, "codigo": i.code, "nombre": i.name, "unidad": i.unit_of_measure,
        "linea_base": base, "meta": meta, "tipo": "manual" if manual else "proyectos",
        "actual": None if actual is None else round(actual, 2),
        "avance": avance, "estado": m.estado_de(avance), "fuente": i.verification_source,
        "proyectos": [{"id": p.id, "nombre": p.name} for p in proyectos],
    }


@router.get("/objetivos")
def listar_objetivos(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    t = user.tenant_id
    areas = db.query(StrategicArea).filter(StrategicArea.tenant_id == t).order_by(StrategicArea.code).all()
    nombres = {a.id: a.name for a in areas}
    proyectos = db.query(Project).filter(Project.tenant_id == t).order_by(Project.name).all()
    vinculados: dict = {}
    for p in proyectos:
        if p.indicator_id:
            vinculados.setdefault(p.indicator_id, []).append(p)
    objetivos = db.query(StrategicObjective).filter(StrategicObjective.tenant_id == t).order_by(StrategicObjective.code).all()
    editar = user.role == "admin"
    return {
        "puede_editar": editar,
        "areas": [{"id": a.id, "nombre": a.name} for a in areas],
        "proyectos": [
            {"id": p.id, "nombre": p.name, "area_id": p.strategic_area_id, "indicador_id": p.indicator_id}
            for p in proyectos
        ] if editar else [],
        "objetivos": [
            {
                "id": o.id, "codigo": o.code, "descripcion": o.description,
                "area_id": o.area_id, "area": nombres.get(o.area_id, ""),
                "indicadores": [_indicador_json(i, vinculados.get(i.id, [])) for i in sorted(o.indicators, key=lambda x: x.code)],
            }
            for o in objetivos
        ],
    }


def _codigo_libre(db: Session, modelo, tenant_id: str, prefijo: str) -> str:
    usados = {c for (c,) in db.query(modelo.code).filter(modelo.tenant_id == tenant_id).all()}
    n = 1
    while f"{prefijo}-{n:03d}" in usados:
        n += 1
    return f"{prefijo}-{n:03d}"


def _area(db: Session, user: User, area_id: str) -> StrategicArea:
    a = db.query(StrategicArea).filter(StrategicArea.id == area_id, StrategicArea.tenant_id == user.tenant_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Área no encontrada.")
    return a


def _objetivo(db: Session, user: User, objetivo_id: str) -> StrategicObjective:
    o = db.query(StrategicObjective).filter(
        StrategicObjective.id == objetivo_id, StrategicObjective.tenant_id == user.tenant_id).first()
    if not o:
        raise HTTPException(status_code=404, detail="Objetivo no encontrado.")
    return o


def _indicador(db: Session, user: User, indicador_id: str) -> Indicator:
    i = db.query(Indicator).filter(Indicator.id == indicador_id, Indicator.tenant_id == user.tenant_id).first()
    if not i:
        raise HTTPException(status_code=404, detail="Indicador no encontrado.")
    return i


def _desvincular(db: Session, indicador_ids: list):
    db.query(Project).filter(Project.indicator_id.in_(indicador_ids)).update(
        {Project.indicator_id: None}, synchronize_session=False)


@router.post("/objetivos", status_code=201)
def crear_objetivo(data: ObjetivoIn, db: Session = Depends(get_db), user: User = Depends(solo_admin)):
    _area(db, user, data.area_id)
    o = StrategicObjective(
        tenant_id=user.tenant_id, area_id=data.area_id, code=_codigo_libre(db, StrategicObjective, user.tenant_id, "OBJ"),
        description=data.descripcion.strip(), target_year=settings.GESTION,
    )
    db.add(o)
    registrar(db, user, "Creó un objetivo", o.description)
    db.commit()
    return {"id": o.id}


@router.put("/objetivos/{objetivo_id}")
def editar_objetivo(objetivo_id: str, data: ObjetivoIn, db: Session = Depends(get_db), user: User = Depends(solo_admin)):
    o = _objetivo(db, user, objetivo_id)
    _area(db, user, data.area_id)
    o.area_id, o.description = data.area_id, data.descripcion.strip()
    registrar(db, user, "Editó un objetivo", o.description)
    db.commit()
    return {"id": o.id}


@router.delete("/objetivos/{objetivo_id}", status_code=204)
def eliminar_objetivo(objetivo_id: str, db: Session = Depends(get_db), user: User = Depends(solo_admin)):
    o = _objetivo(db, user, objetivo_id)
    _desvincular(db, [i.id for i in o.indicators])
    registrar(db, user, "Eliminó un objetivo", o.description)
    db.delete(o)
    db.commit()
    return Response(status_code=204)


def _guardar_indicador(db: Session, user: User, i: Indicator, data: IndicadorIn, accion: str):
    i.name, i.unit_of_measure = data.nombre.strip(), data.unidad.strip()
    i.baseline_value, i.target_value = data.linea_base, data.meta
    i.calculation_type = "manual_evidence" if data.tipo == "manual" else "automatic_projects"
    i.current_value = data.actual if data.tipo == "manual" else None
    i.verification_source = (data.fuente or "").strip() or None
    db.add(i)
    db.flush()
    _desvincular(db, [i.id])
    if data.proyecto_ids:
        n = db.query(Project).filter(Project.tenant_id == user.tenant_id, Project.id.in_(data.proyecto_ids)).update(
            {Project.indicator_id: i.id}, synchronize_session=False)
        if n != len(set(data.proyecto_ids)):
            raise HTTPException(status_code=422, detail="Alguno de los proyectos elegidos no existe.")
    valor = f" · valor actual {data.actual:g}" if data.tipo == "manual" and data.actual is not None else ""
    registrar(db, user, accion, f"{i.name} · meta {data.meta:g} {i.unit_of_measure}{valor}")
    db.commit()
    return {"id": i.id}


@router.post("/objetivos/{objetivo_id}/indicadores", status_code=201)
def crear_indicador(objetivo_id: str, data: IndicadorIn, db: Session = Depends(get_db), user: User = Depends(solo_admin)):
    o = _objetivo(db, user, objetivo_id)
    i = Indicator(tenant_id=user.tenant_id, objective_id=o.id, code=_codigo_libre(db, Indicator, user.tenant_id, "IND"))
    return _guardar_indicador(db, user, i, data, "Creó un indicador")


@router.put("/indicadores/{indicador_id}")
def editar_indicador(indicador_id: str, data: IndicadorIn, db: Session = Depends(get_db), user: User = Depends(solo_admin)):
    return _guardar_indicador(db, user, _indicador(db, user, indicador_id), data, "Editó un indicador")


@router.delete("/indicadores/{indicador_id}", status_code=204)
def eliminar_indicador(indicador_id: str, db: Session = Depends(get_db), user: User = Depends(solo_admin)):
    i = _indicador(db, user, indicador_id)
    _desvincular(db, [i.id])
    registrar(db, user, "Eliminó un indicador", i.name)
    db.delete(i)
    db.commit()
    return Response(status_code=204)
