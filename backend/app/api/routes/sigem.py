from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.api.deps import get_db, get_current_user, require_roles, scope_projects, ROLES_REUNION
from app.models.project import Project
from app.models.user import User
from app.services import sigem_metrics as m, sigem_import

router = APIRouter(prefix="/sigem", tags=["SIGEM · Tablero, alertas y asignación"])


def _alcance_label(user: User) -> str:
    if user.role == "director":
        return f"{user.full_name}"
    return user.full_name


def _cargar(db: Session, user: User, corte: str):
    proyectos = scope_projects(db.query(Project), user).order_by(Project.codigo_sigep).all()
    return proyectos, m.filas_proyectos(db, proyectos, corte)


@router.get("/periodos")
def periodos(_: User = Depends(get_current_user)):
    return {"periodos": m.PERIODOS, "ultimo": m.PERIODOS[-1]["value"]}


@router.get("/dashboard")
def dashboard(
    corte: Optional[str] = None,
    apertura: Optional[str] = None,
    direccion: Optional[str] = None,
    responsable: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Tablero por jerarquía. `grupos` se calcula sobre todo el alcance del usuario;
    resumen, curvas y proyectos respetan el filtro de la tarjeta tocada."""
    corte = m.normalizar_corte(corte)
    _, filas = _cargar(db, user, corte)

    filtradas = [
        f for f in filas
        if (not apertura or f["apertura_programatica"] == apertura)
        and (not direccion or f["direccion"] == direccion)
        and (not responsable or f["responsable_cargo"] == responsable)
    ]
    res = m.resumen(filtradas)

    # Comparativo con el corte anterior (mismo filtro) y contador de alertas del alcance completo
    anterior = None
    idx = [x["value"] for x in m.PERIODOS].index(corte)
    if idx > 0:
        prev = m.PERIODOS[idx - 1]["value"]
        _, filas_prev = _cargar(db, user, prev)
        ids = {f["id"] for f in filtradas}
        rp = m.resumen([f for f in filas_prev if f["id"] in ids])
        anterior = {
            "corte": prev, "corte_label": m.periodo_label(prev),
            "fin_ejecutado_pct_vigente": rp["fin"]["ejecutado_pct_vigente"],
            "fisico_ejecutadas": rp["fisico"]["ejecutadas"],
        }
    lista_alertas = m.alertas(filas, corte)
    n_criticas = sum(1 for a in lista_alertas if any(x["nivel"] == "critico" for x in a["motivos"]))

    cur = m.curvas(db, [f["id"] for f in filtradas], corte, res["vigente"], res["fisico"]["programadas_gestion"])
    return {
        "corte": corte,
        "corte_label": m.periodo_label(corte),
        "periodos": m.PERIODOS,
        "usuario": {
            "id": user.id, "nombre": user.full_name, "rol": user.role, "etiqueta": _alcance_label(user),
            "direccion": user.direccion, "cargo": user.cargo,
            "modo_reunion": user.role in ROLES_REUNION,
        },
        "filtro": {"apertura": apertura, "direccion": direccion, "responsable": responsable},
        "umbrales": {"ruta": m.UMBRAL_RUTA, "riesgo": m.UMBRAL_RIESGO},
        "resumen": res,
        "anterior": anterior,
        "alertas_resumen": {"total": len(lista_alertas), "criticas": n_criticas},
        "curva_fin": cur["fin"],
        "curva_fisico": cur["fisico"],
        "grupos": {
            "apertura": m.grupos(filas, "apertura_programatica", "Apertura programática"),
            "direccion": m.grupos(filas, "direccion", "Dirección"),
            "responsable": m.grupos(filas, "responsable_cargo", "responsable"),
        },
        "proyectos": filtradas,
    }


@router.get("/alertas")
def alertas(
    corte: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    corte = m.normalizar_corte(corte)
    _, filas = _cargar(db, user, corte)
    lista = m.alertas(filas, corte)
    return {
        "corte": corte, "corte_label": m.periodo_label(corte),
        "usuario": _alcance_label(user),
        "umbrales": {"ruta": m.UMBRAL_RUTA, "riesgo": m.UMBRAL_RIESGO},
        "total": len(lista), "alertas": lista,
    }


# ----------------------------- Asignación (admin) -----------------------------

class AsignarResponsable(BaseModel):
    user_id: str


@router.get("/asignacion")
def asignacion(db: Session = Depends(get_db), admin: User = Depends(require_roles(["admin"]))):
    proyectos = db.query(Project).filter(Project.tenant_id == admin.tenant_id).order_by(Project.codigo_sigep).all()
    responsables = db.query(User).filter(
        User.tenant_id == admin.tenant_id, User.role == "tecnico", User.is_active == True  # noqa: E712
    ).order_by(User.cargo).all()
    return {
        "responsables": [
            {"id": u.id, "cargo": u.cargo or u.full_name, "direccion": u.direccion, "username": u.username}
            for u in responsables
        ],
        "proyectos": [
            {
                "id": p.id, "codigo_sigep": p.codigo_sigep or p.code, "nombre": p.name,
                "apertura_programatica": p.apertura_programatica, "direccion": p.direccion,
                "responsable_id": p.responsible_id, "responsable_cargo": p.responsable_cargo,
                "presupuesto_vigente": float(p.presupuesto_vigente or 0),
            }
            for p in proyectos
        ],
    }


@router.patch("/proyectos/{project_id}/responsable")
def asignar_responsable(
    project_id: str, data: AsignarResponsable,
    db: Session = Depends(get_db), admin: User = Depends(require_roles(["admin"])),
):
    p = db.query(Project).filter(Project.id == project_id, Project.tenant_id == admin.tenant_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado.")
    u = db.query(User).filter(
        User.id == data.user_id, User.tenant_id == admin.tenant_id, User.is_active == True  # noqa: E712
    ).first()
    if not u or u.role != "tecnico":
        raise HTTPException(status_code=422, detail="El responsable debe ser un usuario operativo activo.")
    p.responsible_id = u.id
    p.responsable_cargo = u.cargo or u.full_name
    p.direccion = u.direccion
    db.commit()
    return {"id": p.id, "responsable_id": u.id, "responsable_cargo": p.responsable_cargo, "direccion": p.direccion}


@router.get("/plantilla")
def descargar_plantilla(_: User = Depends(require_roles(["admin"]))):
    return Response(
        sigem_import.plantilla_xlsx(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="plantilla_sigem.xlsx"'},
    )


@router.post("/importar")
async def importar_excel(archivo: UploadFile = File(...), db: Session = Depends(get_db),
                         admin: User = Depends(require_roles(["admin"]))):
    contenido = await archivo.read()
    if len(contenido) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="El archivo supera 10 MB.")
    res = sigem_import.importar(db, admin.tenant_id, contenido)
    if not res["ok"]:
        raise HTTPException(status_code=422, detail=res)
    return res
