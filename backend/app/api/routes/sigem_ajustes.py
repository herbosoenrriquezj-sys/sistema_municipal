"""Bitácora y ajustes del municipio. Todo es solo para el administrador."""
import re
import smtplib
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_roles
from app.models.sigem_bitacora import SigemBitacora
from app.models.tenant import Tenant
from app.models.user import User
from app.services import sigem_avisos, sigem_municipio
from app.services.sigem_bitacora import registrar

router = APIRouter(prefix="/sigem", tags=["Bitácora y ajustes"])
solo_admin = require_roles(["admin"])
POR_PAGINA = 50
CORREO = re.compile(r"^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$")


@router.get("/bitacora")
def bitacora(
    buscar: Optional[str] = Query(None, max_length=100), saltar: int = Query(0, ge=0),
    db: Session = Depends(get_db), admin: User = Depends(solo_admin),
):
    q = db.query(SigemBitacora).filter(SigemBitacora.tenant_id == admin.tenant_id)
    if buscar and buscar.strip():
        patron = f"%{buscar.strip()}%"
        q = q.filter(or_(SigemBitacora.usuario.ilike(patron), SigemBitacora.accion.ilike(patron),
                         SigemBitacora.detalle.ilike(patron)))
    filas = q.order_by(SigemBitacora.creado.desc()).offset(saltar).limit(POR_PAGINA).all()
    return {
        "total": q.count(),
        "registros": [
            {"id": r.id, "usuario": r.usuario, "rol": r.rol, "accion": r.accion, "detalle": r.detalle,
             "creado": r.creado.isoformat() + "Z"}
            for r in filas
        ],
    }


def _correo_valido(correo: str) -> str:
    correo = correo.strip()
    if correo and not CORREO.match(correo):
        raise HTTPException(status_code=422, detail="Ese correo no está bien escrito.")
    return correo


@router.get("/ajustes")
def ver_ajustes(db: Session = Depends(get_db), admin: User = Depends(solo_admin)):
    usuarios = db.query(User).filter(User.tenant_id == admin.tenant_id, User.is_active == True).order_by(User.full_name).all()  # noqa: E712
    return {
        "datos": sigem_municipio.leer(db.get(Tenant, admin.tenant_id)),
        "correo_configurado": sigem_avisos.configurado(),
        "usuarios": [
            {"id": u.id, "nombre": u.full_name, "usuario": u.username, "rol": u.role, "correo": u.correo_avisos or ""}
            for u in usuarios
        ],
    }


class Ajustes(BaseModel):
    nombre: str = Field(min_length=2, max_length=60)
    institucion: str = Field(min_length=5, max_length=150)
    direccion: str = Field("", max_length=200)
    telefono: str = Field("", max_length=50)
    correo: str = Field("", max_length=120)
    firma_elaborado: str = Field("", max_length=120)
    firma_aprobado: str = Field("", max_length=120)
    avisos: bool = True


@router.put("/ajustes")
def guardar_ajustes(data: Ajustes, db: Session = Depends(get_db), admin: User = Depends(solo_admin)):
    datos = {k: v.strip() if isinstance(v, str) else v for k, v in data.model_dump().items()}
    if len(datos["nombre"]) < 2 or len(datos["institucion"]) < 5:
        raise HTTPException(status_code=422, detail="Escriba el nombre del municipio y de la institución.")
    datos["correo"] = _correo_valido(datos["correo"])
    t = db.get(Tenant, admin.tenant_id)
    antes = sigem_municipio.leer(t)
    cambios = [k for k, v in datos.items() if antes[k] != v]
    sigem_municipio.guardar(t, datos)
    if cambios:
        registrar(db, admin, "Cambió los ajustes del municipio", "Campos: " + ", ".join(cambios))
    db.commit()
    return {"ok": True}


class Correo(BaseModel):
    correo: str = Field("", max_length=150)


@router.put("/ajustes/correos/{user_id}")
def guardar_correo(user_id: str, data: Correo, db: Session = Depends(get_db), admin: User = Depends(solo_admin)):
    u = db.query(User).filter(User.id == user_id, User.tenant_id == admin.tenant_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    correo = _correo_valido(data.correo)
    u.correo_avisos = correo or None
    registrar(db, admin, "Cambió un correo de avisos", f"Usuario {u.full_name}: {correo or 'sin correo'}")
    db.commit()
    return {"ok": True}


@router.post("/ajustes/correo-prueba")
def correo_de_prueba(data: Correo, _: User = Depends(solo_admin)):
    correo = _correo_valido(data.correo)
    if not correo:
        raise HTTPException(status_code=422, detail="Escriba a qué correo enviar la prueba.")
    if not sigem_avisos.configurado():
        raise HTTPException(status_code=409, detail="Todavía no se configuró la cuenta que envía los correos.")
    try:
        sigem_avisos.enviar_correo(correo, "SIGEM: correo de prueba", "Si lee esto, los avisos por correo funcionan.")
    except smtplib.SMTPAuthenticationError:
        raise HTTPException(status_code=502, detail="El servidor de correo rechazó el usuario o la contraseña.")
    except Exception:
        raise HTTPException(status_code=502, detail="No se pudo conectar con el servidor de correo. Revise la configuración.")
    return {"ok": True}
