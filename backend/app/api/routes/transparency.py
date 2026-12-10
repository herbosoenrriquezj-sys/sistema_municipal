"""Portal de transparencia (Ley 341): datos públicos del POA y buzón de consultas vecinales.

El portal está apagado hasta que el administrador lo publica. Los datos personales de quienes
escriben solo los ve el administrador.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user, require_roles, oauth2_scheme
from app.api.routes.sigem_objetivos import _indicador_json
from app.core.config import settings
from app.models.citizen import CitizenInquiry
from app.models.project import Project
from app.models.strategic import StrategicObjective
from app.models.tenant import Tenant
from app.models.user import User
from app.services import sigem_metrics as m, sigem_municipio, sigem_avisos
from app.services.sigem_bitacora import registrar

router = APIRouter(prefix="/transparency", tags=["Transparencia y Control Social (Ley 341)"])
solo_admin = require_roles(["admin"])
MAX_CONSULTAS_POR_HORA = 30  # freno básico contra envíos masivos


def _municipio(db: Session) -> Tenant:
    t = db.query(Tenant).order_by(Tenant.created_at).first()
    if not t:
        raise HTTPException(status_code=404, detail="Municipio no configurado.")
    return t


def _es_admin(db: Session, token: Optional[str]) -> bool:
    if not token:
        return False
    try:
        return get_current_user(token, db).role == "admin"
    except HTTPException:
        return False


@router.get("/portal")
def portal(db: Session = Depends(get_db), token: Optional[str] = Depends(oauth2_scheme)):
    t = _municipio(db)
    activo = bool(t.portal_activo)
    datos = sigem_municipio.leer(t)
    base = {"activo": activo, "vista_previa": False, "municipio": t.name, "gestion": settings.GESTION,
            "contacto": {c: datos[c] for c in ("direccion", "telefono", "correo")}}
    if not activo:
        if not _es_admin(db, token):
            return base
        base["vista_previa"] = True

    corte = m.normalizar_corte(None)
    proyectos = db.query(Project).filter(Project.tenant_id == t.id).order_by(Project.name).all()
    filas = m.filas_proyectos(db, proyectos, corte)
    res = m.resumen(filas)
    por_indicador: dict = {}
    for p in proyectos:
        if p.indicator_id:
            por_indicador.setdefault(p.indicator_id, []).append(p)
    objetivos = db.query(StrategicObjective).filter(StrategicObjective.tenant_id == t.id).order_by(StrategicObjective.code).all()

    def publico(i):
        j = _indicador_json(i, por_indicador.get(i.id, []))
        return {k: j[k] for k in ("nombre", "unidad", "meta", "actual", "avance", "estado")}

    # Solo lo que es público: sin nombres de funcionarios, fotos ni observaciones internas
    return {
        **base,
        "corte": m.periodo_label(corte),
        "resumen": {
            "proyectos": res["n_proyectos"], "vigente": res["vigente"], "ejecutado": res["fin"]["ejecutado"],
            "ejecutado_pct": res["fin"]["ejecutado_pct_vigente"], "avance_fisico": res["fisico"]["indice"],
        },
        "areas": [
            {"nombre": g["titulo"], "proyectos": g["n"], "vigente": g["vigente"]}
            for g in sorted(m.grupos(filas, "apertura_programatica", "Apertura"), key=lambda g: -g["vigente"])
        ],
        "proyectos": [
            {"id": f["id"], "nombre": f["nombre"], "area": f["apertura_programatica"] or "Sin área",
             "vigente": f["presupuesto_vigente"], "ejecutado": f["presupuesto_ejecutado"],
             "ejecutado_pct": m.indice(f["presupuesto_ejecutado"], f["presupuesto_vigente"]),
             "avance_fisico": f["fis_indice"], "estado": f["estado"]}
            for f in sorted(filas, key=lambda f: -f["presupuesto_vigente"])
        ],
        "objetivos": [
            {"descripcion": o.description, "indicadores": [publico(i) for i in sorted(o.indicators, key=lambda x: x.code)]}
            for o in objetivos
        ],
    }


class Publicacion(BaseModel):
    activo: bool


@router.put("/estado")
def publicar(data: Publicacion, db: Session = Depends(get_db), admin: User = Depends(solo_admin)):
    t = db.get(Tenant, admin.tenant_id)
    t.portal_activo = data.activo
    registrar(db, admin, "Publicó el portal" if data.activo else "Ocultó el portal")
    db.commit()
    return {"activo": data.activo}


class ConsultaIn(BaseModel):
    nombre: str = Field(min_length=3, max_length=150)
    contacto: str = Field(min_length=5, max_length=100)
    comunidad: str = Field(min_length=2, max_length=50)
    mensaje: str = Field(min_length=10, max_length=1000)
    proyecto_id: Optional[str] = None
    sitio_web: str = ""  # campo trampa: las personas no lo ven, los robots lo llenan


@router.post("/consultas", status_code=201)
def enviar_consulta(data: ConsultaIn, db: Session = Depends(get_db)):
    t = _municipio(db)
    if not t.portal_activo:
        raise HTTPException(status_code=403, detail="El portal todavía no está publicado.")
    if data.sitio_web:
        return {"ok": True}
    hace_una_hora = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=1)
    if db.query(CitizenInquiry).filter(CitizenInquiry.tenant_id == t.id,
                                       CitizenInquiry.created_at >= hace_una_hora).count() >= MAX_CONSULTAS_POR_HORA:
        raise HTTPException(status_code=429, detail="Se recibieron muchas consultas. Intente de nuevo en una hora.")
    proyecto_id = None
    if data.proyecto_id:
        p = db.query(Project.id).filter(Project.id == data.proyecto_id, Project.tenant_id == t.id).first()
        proyecto_id = p[0] if p else None
    db.add(CitizenInquiry(
        tenant_id=t.id, project_id=proyecto_id, district=data.comunidad.strip(), citizen_name=data.nombre.strip(),
        citizen_contact=data.contacto.strip(), message=data.mensaje.strip(),
    ))
    db.commit()
    # El correo no lleva datos del vecino: se ven solo dentro del sistema
    sigem_avisos.avisar(db, t.id, sigem_avisos.administradores(db, t.id), "SIGEM: nueva consulta de un vecino",
                        "Llegó una consulta al portal de transparencia. Ingrese a la pestaña Transparencia para verla.")
    return {"ok": True}


@router.get("/consultas")
def listar_consultas(db: Session = Depends(get_db), admin: User = Depends(solo_admin)):
    t = db.get(Tenant, admin.tenant_id)
    lista = db.query(CitizenInquiry).filter(CitizenInquiry.tenant_id == t.id).order_by(CitizenInquiry.created_at.desc()).limit(200).all()
    return {
        "portal_activo": bool(t.portal_activo),
        "consultas": [
            {"id": c.id, "nombre": c.citizen_name, "contacto": c.citizen_contact, "comunidad": c.district,
             "mensaje": c.message, "proyecto": c.project.name if c.project else None,
             "respuesta": c.official_response, "creado": c.created_at.isoformat() + "Z"}
            for c in lista
        ],
    }


class Respuesta(BaseModel):
    respuesta: str = Field(min_length=3, max_length=1000)


@router.post("/consultas/{consulta_id}/respuesta")
def responder_consulta(consulta_id: str, data: Respuesta, db: Session = Depends(get_db), admin: User = Depends(solo_admin)):
    c = db.query(CitizenInquiry).filter(CitizenInquiry.id == consulta_id, CitizenInquiry.tenant_id == admin.tenant_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Consulta no encontrada.")
    c.official_response, c.status = data.respuesta.strip(), "responded"
    c.responded_by_id, c.responded_at = admin.id, datetime.now(timezone.utc)
    registrar(db, admin, "Atendió una consulta vecinal", f"Comunidad {c.district}")
    db.commit()
    return {"ok": True}
