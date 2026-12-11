"""Mapa del municipio: su límite, las comunidades con sus proyectos y las fotos de avance tomadas con ubicación.

El límite y las comunidades vienen de app/data/limite_<municipio>.json y comunidades_<municipio>.json. Un proyecto se ubica en la
comunidad que eligió el administrador; si no eligió ninguna, en las que su nombre menciona.
"""
import json
import re
import unicodedata
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_roles, scope_projects
from app.core.config import settings
from app.models.project import Project
from app.models.sigem_respaldo import SigemRespaldo
from app.models.user import User
from app.services import sigem_metrics as m
from app.services.sigem_bitacora import registrar

router = APIRouter(prefix="/sigem", tags=["Mapa"])
DATOS = Path(__file__).resolve().parents[2] / "data"
TODO_EL_MUNICIPIO = "-"


def _normal(texto: str) -> str:
    """Mayúsculas, sin acentos ni signos, para comparar nombres."""
    plano = unicodedata.normalize("NFD", texto.upper()).encode("ascii", "ignore").decode()
    return " ".join(re.sub(r"[^A-Z0-9]", " ", plano).split())


def _cargar_datos(tipo: str) -> list:
    municipio = _normal(settings.MUNICIPIO_NOMBRE).lower().replace(" ", "_")
    archivo = DATOS / f"{tipo}_{municipio}.json"
    return json.loads(archivo.read_text(encoding="utf-8")) if archivo.is_file() else []


def ubicar(nombre_proyecto: str, comunidades: list) -> list:
    """Comunidades mencionadas en el nombre. Las de nombre más largo se buscan primero,
    para que «San José de Molles» no cuente también como «Molles»."""
    texto = _normal(nombre_proyecto)
    propio = _normal(settings.MUNICIPIO_NOMBRE)  # casi todos los proyectos nombran al municipio
    halladas = []
    for c in sorted(comunidades, key=lambda c: -len(c["nombre"])):
        nombre = _normal(c["nombre"])
        if nombre == propio:
            continue
        patron = r"\b" + " ?".join(nombre.split()) + r"\b"  # «Pata Llajta» y «Patallajta»
        if re.search(patron, texto):
            halladas.append(c["nombre"])
            texto = re.sub(patron, " ", texto)
    return halladas


@router.get("/mapa")
def mapa(corte: Optional[str] = None, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    proyectos = scope_projects(db.query(Project), user).all()
    filas = m.filas_proyectos(db, proyectos, m.normalizar_corte(corte))
    comunidades = _cargar_datos("comunidades")
    elegidas = {p.id: p.comunidad for p in proyectos}
    conocidas = {c["nombre"] for c in comunidades}
    por_comunidad: dict = {}
    ubicados = set()
    obras = []
    for f in filas:
        elegida = elegidas.get(f["id"]) or ""
        if elegida == TODO_EL_MUNICIPIO:
            donde = []
        elif elegida in conocidas:
            donde = [elegida]
        else:
            donde = ubicar(f["nombre"], comunidades)
        obras.append({"id": f["id"], "nombre": f["nombre"], "elegida": elegida, "donde": donde})
        for nombre in donde:
            ubicados.add(f["id"])
            por_comunidad.setdefault(nombre, []).append(
                {"id": f["id"], "nombre": f["nombre"], "estado": f["estado"], "vigente": f["presupuesto_vigente"]})

    nombres = {p.id: p.name for p in proyectos}
    # Solo las columnas necesarias: el contenido de las fotos no se carga
    fotos = db.query(
        SigemRespaldo.id, SigemRespaldo.project_id, SigemRespaldo.latitud, SigemRespaldo.longitud, SigemRespaldo.subido_por
    ).filter(SigemRespaldo.project_id.in_(list(nombres)), SigemRespaldo.latitud != None,  # noqa: E711
             SigemRespaldo.longitud != None).all()  # noqa: E711
    return {
        "limite": _cargar_datos("limite"),  # lista de contornos [[lat, lng], ...]
        "comunidades": [{**c, "proyectos": por_comunidad.get(c["nombre"], [])} for c in comunidades],
        "fotos": [
            {"id": f.id, "project_id": f.project_id, "proyecto": nombres[f.project_id],
             "lat": f.latitud, "lng": f.longitud, "subido_por": f.subido_por}
            for f in fotos
        ],
        "total_proyectos": len(filas),
        "ubicados": len(ubicados),
        # Lista para elegir la comunidad de cada obra; solo la recibe quien puede cambiarla
        "obras": obras if user.role in ("admin", "super_admin") and comunidades else [],
    }


class UbicacionDatos(BaseModel):
    comunidad: str  # nombre de la comunidad, "-" (todo el municipio) o "" (según el nombre)


@router.put("/mapa/proyectos/{project_id}")
def elegir_comunidad(project_id: str, datos: UbicacionDatos, db: Session = Depends(get_db),
                     user: User = Depends(require_roles(["admin"]))):
    proyecto = scope_projects(db.query(Project), user).filter(Project.id == project_id).first()
    if not proyecto:
        raise HTTPException(404, "No se encontró la obra.")
    validas = {"", TODO_EL_MUNICIPIO} | {c["nombre"] for c in _cargar_datos("comunidades")}
    if datos.comunidad not in validas:
        raise HTTPException(422, "Esa comunidad no está en el mapa del municipio.")
    proyecto.comunidad = datos.comunidad or None
    texto = {"": "según su nombre", TODO_EL_MUNICIPIO: "todo el municipio"}.get(datos.comunidad, datos.comunidad)
    registrar(db, user, "Cambió la ubicación de una obra", f"{proyecto.name[:120]}: {texto}")
    db.commit()
    return {"ok": True}
