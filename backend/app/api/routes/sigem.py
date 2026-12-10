from datetime import datetime, timezone
from typing import Any, Dict, Literal, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.api.deps import get_db, get_current_user, require_roles, scope_projects, ROLES_REUNION
from app.models.project import Project, ProjectMonthlyProgress
from app.models.sigem_tarea import SigemTarea
from app.models.sigem_respaldo import SigemRespaldo
from app.models.sigem_revision import SigemRevision
from app.models.sigem_reprogramacion import SigemReprogramacion
from app.models.user import User
from app.models.tenant import Tenant
from app.services import sigem_metrics as m, sigem_import, sigem_reportes, sigem_municipio, sigem_avisos
from app.services.sigem_bitacora import registrar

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


# ----------------------------- Informes descargables -----------------------------

@router.get("/reportes/{formato}")
def descargar_informe(
    formato: Literal["pdf", "xlsx", "pptx"],
    corte: Optional[str] = None,
    apertura: Optional[str] = None,
    direccion: Optional[str] = None,
    responsable: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Informe con lo mismo que el usuario ve en su tablero (mismo alcance, corte y filtro)."""
    corte = m.normalizar_corte(corte)
    _, filas = _cargar(db, user, corte)
    filas = [
        f for f in filas
        if (not apertura or f["apertura_programatica"] == apertura)
        and (not direccion or f["direccion"] == direccion)
        and (not responsable or f["responsable_cargo"] == responsable)
    ]
    alcance = apertura or direccion or responsable or _alcance_label(user)
    generar, tipo = sigem_reportes.FORMATOS[formato]
    municipio = sigem_municipio.leer(db.get(Tenant, user.tenant_id))
    return Response(
        generar(sigem_reportes.preparar(filas, corte, alcance, municipio)), media_type=tipo,
        headers={"Content-Disposition": f'attachment; filename="SIGEM_informe_{corte}.{formato}"'},
    )


# ----------------------------- Detalle de proyecto -----------------------------

@router.get("/proyectos/{project_id}")
def detalle_proyecto(
    project_id: str, corte: Optional[str] = None,
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    corte = m.normalizar_corte(corte)
    p = scope_projects(db.query(Project), user).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado.")
    fila = m.filas_proyectos(db, [p], corte)[0]
    con_alerta = m.alertas([fila], corte)

    meses = {r.periodo: r for r in db.query(ProjectMonthlyProgress).filter(ProjectMonthlyProgress.project_id == p.id).all()}
    forma5, ap, ae = [], 0.0, 0.0
    for per in m.PERIODOS:
        r = meses.get(per["value"])
        prog = float(r.fin_programado) if r else 0.0
        dentro = per["value"] <= corte
        ejec = (float(r.fin_ejecutado) if r else 0.0) if dentro else None
        ap += prog
        ae += ejec or 0.0
        forma5.append({"mes": per["label"], "programado": prog, "ejecutado": ejec,
                       "prog_acumulado": ap, "ejec_acumulado": ae if dentro else None})

    tareas = db.query(SigemTarea).filter(SigemTarea.project_id == p.id).order_by(SigemTarea.codigo).all()
    return {
        "proyecto": fila, "corte": corte, "corte_label": m.periodo_label(corte),
        "mes_corte": int(corte[-2:]),
        "motivos": con_alerta[0]["motivos"] if con_alerta else [],
        "forma5": forma5,
        "puede_registrar": _puede_registrar(user, p),
        "puede_aprobar": _puede_aprobar(user, p),
        "reprogramaciones": _reprogramaciones_json(db, [p], db.query(SigemReprogramacion)
                                                   .filter(SigemReprogramacion.project_id == p.id)
                                                   .order_by(SigemReprogramacion.creado.desc()).limit(20).all()),
        "revisiones": _revisiones_json(db, [p], db.query(SigemRevision).filter(SigemRevision.project_id == p.id)
                                       .order_by(SigemRevision.creado.desc()).limit(20).all()),
        "respaldos": [
            {"id": r.id, "tarea_codigo": r.tarea_codigo, "mes": r.mes, "nombre": r.nombre, "tipo": r.tipo,
             "latitud": r.latitud, "longitud": r.longitud, "subido_por": r.subido_por,
             "creado": r.creado.isoformat() + "Z"}
            for r in db.query(SigemRespaldo).filter(SigemRespaldo.project_id == p.id).order_by(SigemRespaldo.creado.desc()).all()
        ],
        "tareas": [
            {"codigo": t.codigo, "nombre": t.nombre, "grupo_codigo": t.grupo_codigo, "grupo_nombre": t.grupo_nombre,
             "mes_inicio": t.mes_inicio, "mes_fin": t.mes_fin, "ponderacion": float(t.ponderacion),
             "programado": t.programado, "ejecutado": t.ejecutado}
            for t in tareas
        ],
    }


# ----------------------------- Registro de avance -----------------------------
# El responsable operativo envía el avance físico de sus tareas y queda pendiente hasta que
# el director de su dirección (o el administrador) lo apruebe. Lo que registra el administrador cuenta de inmediato.

class RegistrarAvance(BaseModel):
    codigo: str
    mes: int = Field(ge=1, le=12)
    porcentaje: float = Field(ge=0, le=100)


def _puede_registrar(user: User, p: Project) -> bool:
    return user.role == "admin" or (user.role == "tecnico" and p.responsible_id == user.id)


def _recontar_tareas(db: Session, p: Project):
    """Actualiza cuántas tareas se concluyeron cada mes, que es lo que usan el tablero y las alertas."""
    tareas = db.query(SigemTarea).filter(SigemTarea.project_id == p.id).all()
    filas = {r.periodo: r for r in db.query(ProjectMonthlyProgress).filter(ProjectMonthlyProgress.project_id == p.id).all()}
    anterior = 0
    for i, per in enumerate(m.PERIODOS):
        concluidas = sum(1 for t in tareas if sum(t.ejecutado[:i + 1]) >= 99.5)
        fila = filas.get(per["value"])
        if not fila:
            fila = ProjectMonthlyProgress(tenant_id=p.tenant_id, project_id=p.id, periodo=per["value"],
                                          fin_programado=0, fin_ejecutado=0, tareas_programadas=0)
            db.add(fila)
        fila.tareas_ejecutadas = concluidas - anterior
        anterior = concluidas
    p.tareas_ejecutadas = anterior


def _puede_aprobar(user: User, p: Project) -> bool:
    return user.role == "admin" or (user.role == "director" and p.direccion == user.direccion)


def _validar_total(valores: list, mes: int, porcentaje: float):
    otros_meses = sum(valores) - valores[mes - 1]
    # Se tolera medio punto por los redondeos (p. ej. tres meses de 33,33 %)
    if porcentaje > valores[mes - 1] and otros_meses + porcentaje > 100.5:
        disponible = max(0, round(100 - otros_meses))
        raise HTTPException(status_code=422, detail=f"La tarea pasaría del 100 %. En ese mes puede registrar hasta {disponible} %.")


def _aplicar_avance(db: Session, p: Project, t: SigemTarea, mes: int, porcentaje: float):
    valores = list(t.ejecutado)
    _validar_total(valores, mes, porcentaje)
    valores[mes - 1] = porcentaje
    t.ejecutado = valores  # lista nueva para que SQLAlchemy detecte el cambio
    db.flush()
    _recontar_tareas(db, p)


def _pendientes_de_tarea(db: Session, p: Project, codigo: str):
    return db.query(SigemRevision).filter(
        SigemRevision.project_id == p.id, SigemRevision.tarea_codigo == codigo, SigemRevision.estado == "pendiente"
    ).all()


def _revisiones_json(db: Session, proyectos: list, revisiones: list):
    por_id = {p.id: p for p in proyectos}
    tareas = {
        (t.project_id, t.codigo): t.nombre
        for t in db.query(SigemTarea).filter(SigemTarea.project_id.in_({r.project_id for r in revisiones})).all()
    }
    archivos: Dict[tuple, int] = {}
    for r in db.query(SigemRespaldo).filter(SigemRespaldo.project_id.in_({r.project_id for r in revisiones})).all():
        clave = (r.project_id, r.tarea_codigo, r.mes)
        archivos[clave] = archivos.get(clave, 0) + 1
    return [
        {"id": r.id, "project_id": r.project_id, "proyecto": por_id[r.project_id].name,
         "tarea_codigo": r.tarea_codigo, "tarea": tareas.get((r.project_id, r.tarea_codigo), r.tarea_codigo),
         "mes": r.mes, "porcentaje": r.porcentaje, "porcentaje_anterior": r.porcentaje_anterior,
         "estado": r.estado, "observacion": r.observacion, "registrado_por": r.registrado_por,
         "creado": r.creado.isoformat() + "Z", "revisado_por": r.revisado_por,
         "archivos": archivos.get((r.project_id, r.tarea_codigo, r.mes), 0)}
        for r in revisiones
    ]


@router.post("/proyectos/{project_id}/avance")
def registrar_avance(
    project_id: str, data: RegistrarAvance,
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    p = _proyecto_visible(db, user, project_id)
    if not _puede_registrar(user, p):
        raise HTTPException(status_code=403, detail="Solo el responsable del proyecto puede registrar su avance.")
    t = db.query(SigemTarea).filter(SigemTarea.project_id == p.id, SigemTarea.codigo == data.codigo).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tarea no encontrada.")
    porcentaje = round(data.porcentaje, 2)
    pendientes = _pendientes_de_tarea(db, p, t.codigo)
    mismo_mes = [r for r in pendientes if r.mes == data.mes]

    if _puede_aprobar(user, p):
        _aplicar_avance(db, p, t, data.mes, porcentaje)
        for r in mismo_mes:
            db.delete(r)
        registrar(db, user, "Registró avance", f"{p.name} · tarea «{t.nombre}» · mes {data.mes}: {porcentaje:g} %")
        db.commit()
        return {"estado": "aprobado"}

    # El límite del 100 % cuenta también lo que ya está esperando aprobación en otros meses
    valores = list(t.ejecutado)
    for r in pendientes:
        if r.mes != data.mes:
            valores[r.mes - 1] = r.porcentaje
    _validar_total(valores, data.mes, porcentaje)
    for r in mismo_mes:  # un solo pendiente por tarea y mes: el nuevo envío reemplaza al anterior
        db.delete(r)
    db.add(SigemRevision(
        tenant_id=p.tenant_id, project_id=p.id, tarea_codigo=t.codigo, mes=data.mes,
        porcentaje=porcentaje, porcentaje_anterior=t.ejecutado[data.mes - 1],
        registrado_por_id=user.id, registrado_por=user.full_name,
    ))
    detalle = f"{p.name} · tarea «{t.nombre}» · mes {data.mes}: {porcentaje:g} %"
    registrar(db, user, "Envió avance para aprobar", detalle)
    db.commit()
    sigem_avisos.avisar(db, p.tenant_id, sigem_avisos.aprobadores(db, p), "SIGEM: hay un avance por aprobar",
                        f"{user.full_name} envió un avance.\n{detalle}")
    return {"estado": "pendiente"}


# ----------------------------- Aprobación del avance -----------------------------

ROLES_APRUEBAN = ["admin", "director"]


class Revisar(BaseModel):
    aprobar: bool
    observacion: Optional[str] = Field(None, max_length=500)


@router.get("/revisiones")
def revisiones_pendientes(db: Session = Depends(get_db), user: User = Depends(require_roles(ROLES_APRUEBAN))):
    proyectos = scope_projects(db.query(Project), user).all()
    pendientes = db.query(SigemRevision).filter(
        SigemRevision.project_id.in_([p.id for p in proyectos]), SigemRevision.estado == "pendiente"
    ).order_by(SigemRevision.creado).all()
    return _revisiones_json(db, proyectos, pendientes)


@router.post("/revisiones/{revision_id}")
def revisar_avance(
    revision_id: str, data: Revisar,
    db: Session = Depends(get_db), user: User = Depends(require_roles(ROLES_APRUEBAN)),
):
    r = db.query(SigemRevision).filter(
        SigemRevision.id == revision_id, SigemRevision.tenant_id == user.tenant_id
    ).with_for_update().first()
    if not r:
        raise HTTPException(status_code=404, detail="Avance no encontrado. Actualice la página.")
    p = _proyecto_visible(db, user, r.project_id)
    if r.estado != "pendiente":
        raise HTTPException(status_code=409, detail="Ese avance ya fue revisado.")
    observacion = (data.observacion or "").strip()
    if data.aprobar:
        t = db.query(SigemTarea).filter(SigemTarea.project_id == p.id, SigemTarea.codigo == r.tarea_codigo).first()
        if not t:
            raise HTTPException(status_code=404, detail="Tarea no encontrada.")
        _aplicar_avance(db, p, t, r.mes, r.porcentaje)
    elif not observacion:
        raise HTTPException(status_code=422, detail="Escriba el motivo del rechazo.")
    r.estado = "aprobado" if data.aprobar else "rechazado"
    r.observacion = observacion or None
    r.revisado_por = user.full_name
    r.revisado = datetime.now(timezone.utc)
    detalle = f"{p.name} · tarea {r.tarea_codigo} · mes {r.mes}: {r.porcentaje:g} % (enviado por {r.registrado_por})"
    if observacion:
        detalle += f". Observación: {observacion}"
    registrar(db, user, "Aprobó un avance" if data.aprobar else "Rechazó un avance", detalle)
    db.commit()
    sigem_avisos.avisar(db, p.tenant_id, [db.get(User, r.registrado_por_id)], f"SIGEM: su avance fue {r.estado}",
                        f"{user.full_name} revisó su avance: {r.estado}.\n{detalle}")
    return {"estado": r.estado}


# ----------------------------- Desvíos y reprogramación -----------------------------
# El responsable explica el atraso y propone los meses en que hará lo que falta; aprueba su director o el administrador.

class PedirReprogramacion(BaseModel):
    codigo: str
    causa: Literal["Clima", "Presupuesto o desembolsos", "Contratación o adquisiciones",
                   "Conflicto social o comunidad", "Problema técnico", "Otra"]
    justificacion: str = Field(min_length=10, max_length=1000)
    medida: str = Field(min_length=5, max_length=1000)
    desde: int = Field(ge=1, le=12)
    hasta: int = Field(ge=1, le=12)


def _nueva_programacion(t: SigemTarea, desde: int, hasta: int) -> list:
    """Antes de `desde` queda lo realmente ejecutado; lo que falta se reparte en partes iguales hasta `hasta`."""
    nuevo = [t.ejecutado[i] if i < desde - 1 else 0 for i in range(12)]
    falta = 100 - sum(nuevo)
    if falta < 0.5:
        raise HTTPException(status_code=422, detail="Esa tarea ya está concluida; no hay nada que reprogramar.")
    meses = hasta - desde + 1
    parte = round(falta / meses, 2)
    for i in range(desde - 1, hasta):
        nuevo[i] = parte
    nuevo[hasta - 1] = round(falta - parte * (meses - 1), 2)
    return nuevo


def _recontar_programadas(db: Session, p: Project):
    """Actualiza cuántas tareas deben concluirse cada mes después de cambiar la programación."""
    tareas = db.query(SigemTarea).filter(SigemTarea.project_id == p.id).all()
    filas = {r.periodo: r for r in db.query(ProjectMonthlyProgress).filter(ProjectMonthlyProgress.project_id == p.id).all()}
    anterior = 0
    for i, per in enumerate(m.PERIODOS):
        deben = sum(1 for t in tareas if sum(t.programado[:i + 1]) >= 99.5)
        fila = filas.get(per["value"])
        if not fila:
            fila = ProjectMonthlyProgress(tenant_id=p.tenant_id, project_id=p.id, periodo=per["value"],
                                          fin_programado=0, fin_ejecutado=0, tareas_ejecutadas=0)
            db.add(fila)
        fila.tareas_programadas = deben - anterior
        anterior = deben
    p.tareas_programadas = anterior


def _reprogramaciones_json(db: Session, proyectos: list, lista: list):
    por_id = {p.id: p for p in proyectos}
    tareas = {
        (t.project_id, t.codigo): t.nombre
        for t in db.query(SigemTarea).filter(SigemTarea.project_id.in_({r.project_id for r in lista})).all()
    }
    return [
        {"id": r.id, "project_id": r.project_id, "proyecto": por_id[r.project_id].name,
         "tarea_codigo": r.tarea_codigo, "tarea": tareas.get((r.project_id, r.tarea_codigo), r.tarea_codigo),
         "causa": r.causa, "justificacion": r.justificacion, "medida": r.medida, "atraso": r.atraso,
         "desde": r.desde, "hasta": r.hasta, "mes_fin_anterior": r.mes_fin_anterior,
         "estado": r.estado, "observacion": r.observacion, "solicitado_por": r.solicitado_por,
         "creado": r.creado.isoformat() + "Z", "revisado_por": r.revisado_por}
        for r in lista
    ]


@router.post("/proyectos/{project_id}/reprogramaciones", status_code=201)
def pedir_reprogramacion(
    project_id: str, data: PedirReprogramacion,
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    p = _proyecto_visible(db, user, project_id)
    if not _puede_registrar(user, p):
        raise HTTPException(status_code=403, detail="Solo el responsable del proyecto puede pedir una reprogramación.")
    t = db.query(SigemTarea).filter(SigemTarea.project_id == p.id, SigemTarea.codigo == data.codigo).first()
    if not t:
        raise HTTPException(status_code=404, detail="Tarea no encontrada.")
    if data.hasta < data.desde:
        raise HTTPException(status_code=422, detail="El mes final no puede ser anterior al mes inicial.")
    _nueva_programacion(t, data.desde, data.hasta)  # valida que quede algo por hacer
    # Un solo pedido pendiente por tarea: el nuevo reemplaza al anterior
    db.query(SigemReprogramacion).filter(
        SigemReprogramacion.project_id == p.id, SigemReprogramacion.tarea_codigo == t.codigo,
        SigemReprogramacion.estado == "pendiente",
    ).delete()
    atraso = max(0.0, min(100.0, sum(t.programado[:data.desde - 1])) - sum(t.ejecutado[:data.desde - 1]))
    db.add(SigemReprogramacion(
        tenant_id=p.tenant_id, project_id=p.id, tarea_codigo=t.codigo, causa=data.causa,
        justificacion=data.justificacion.strip(), medida=data.medida.strip(), atraso=round(atraso, 2),
        desde=data.desde, hasta=data.hasta, mes_fin_anterior=t.mes_fin,
        solicitado_por_id=user.id, solicitado_por=user.full_name,
    ))
    detalle = f"{p.name} · tarea «{t.nombre}» · nuevos meses {data.desde} a {data.hasta}. Causa: {data.causa}"
    registrar(db, user, "Pidió reprogramar", detalle)
    db.commit()
    sigem_avisos.avisar(db, p.tenant_id, sigem_avisos.aprobadores(db, p), "SIGEM: hay una reprogramación por aprobar",
                        f"{user.full_name} pidió reprogramar una tarea.\n{detalle}")
    return {"estado": "pendiente"}


@router.get("/reprogramaciones")
def reprogramaciones_pendientes(db: Session = Depends(get_db), user: User = Depends(require_roles(ROLES_APRUEBAN))):
    proyectos = scope_projects(db.query(Project), user).all()
    pendientes = db.query(SigemReprogramacion).filter(
        SigemReprogramacion.project_id.in_([p.id for p in proyectos]), SigemReprogramacion.estado == "pendiente"
    ).order_by(SigemReprogramacion.creado).all()
    return _reprogramaciones_json(db, proyectos, pendientes)


@router.post("/reprogramaciones/{reprogramacion_id}")
def revisar_reprogramacion(
    reprogramacion_id: str, data: Revisar,
    db: Session = Depends(get_db), user: User = Depends(require_roles(ROLES_APRUEBAN)),
):
    r = db.query(SigemReprogramacion).filter(
        SigemReprogramacion.id == reprogramacion_id, SigemReprogramacion.tenant_id == user.tenant_id
    ).with_for_update().first()
    if not r:
        raise HTTPException(status_code=404, detail="Pedido no encontrado. Actualice la página.")
    p = _proyecto_visible(db, user, r.project_id)
    if r.estado != "pendiente":
        raise HTTPException(status_code=409, detail="Ese pedido ya fue revisado.")
    observacion = (data.observacion or "").strip()
    if data.aprobar:
        t = db.query(SigemTarea).filter(SigemTarea.project_id == p.id, SigemTarea.codigo == r.tarea_codigo).first()
        if not t:
            raise HTTPException(status_code=404, detail="Tarea no encontrada.")
        nuevo = _nueva_programacion(t, r.desde, r.hasta)
        r.programado_anterior = list(t.programado)
        t.programado = nuevo
        t.mes_inicio = next(i + 1 for i, v in enumerate(nuevo) if v > 0)
        t.mes_fin = r.hasta
        db.flush()
        _recontar_programadas(db, p)
    elif not observacion:
        raise HTTPException(status_code=422, detail="Escriba el motivo del rechazo.")
    r.estado = "aprobado" if data.aprobar else "rechazado"
    r.observacion = observacion or None
    r.revisado_por = user.full_name
    r.revisado = datetime.now(timezone.utc)
    detalle = f"{p.name} · tarea {r.tarea_codigo} · meses {r.desde} a {r.hasta} (pedido por {r.solicitado_por})"
    if observacion:
        detalle += f". Observación: {observacion}"
    registrar(db, user, "Aprobó una reprogramación" if data.aprobar else "Rechazó una reprogramación", detalle)
    db.commit()
    sigem_avisos.avisar(db, p.tenant_id, [db.get(User, r.solicitado_por_id)], "SIGEM: respuesta a su pedido de reprogramación",
                        f"{user.full_name} revisó su pedido de reprogramación: {r.estado}.\n{detalle}")
    return {"estado": r.estado}


# ----------------------------- Respaldos (fotos y documentos) -----------------------------

MAX_RESPALDO = 5 * 1024 * 1024


def _tipo_archivo(b: bytes) -> Optional[str]:
    """Se mira el contenido real del archivo, no el nombre ni lo que diga el navegador."""
    if b.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if b.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        return "image/webp"
    if b.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def _proyecto_visible(db: Session, user: User, project_id: str) -> Project:
    p = scope_projects(db.query(Project), user).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado.")
    return p


def _respaldo_visible(db: Session, user: User, respaldo_id: str):
    r = db.query(SigemRespaldo).filter(SigemRespaldo.id == respaldo_id, SigemRespaldo.tenant_id == user.tenant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Archivo no encontrado.")
    return r, _proyecto_visible(db, user, r.project_id)


@router.post("/proyectos/{project_id}/respaldos", status_code=201)
async def subir_respaldo(
    project_id: str,
    archivo: UploadFile = File(...),
    codigo: str = Form(...),
    mes: int = Form(..., ge=1, le=12),
    latitud: Optional[float] = Form(None, ge=-90, le=90),
    longitud: Optional[float] = Form(None, ge=-180, le=180),
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    p = _proyecto_visible(db, user, project_id)
    if not _puede_registrar(user, p):
        raise HTTPException(status_code=403, detail="Solo el responsable del proyecto puede adjuntar respaldos.")
    if not db.query(SigemTarea.id).filter(SigemTarea.project_id == p.id, SigemTarea.codigo == codigo).first():
        raise HTTPException(status_code=404, detail="Tarea no encontrada.")
    contenido = await archivo.read(MAX_RESPALDO + 1)
    if len(contenido) > MAX_RESPALDO:
        raise HTTPException(status_code=413, detail="El archivo supera 5 MB.")
    tipo = _tipo_archivo(contenido)
    if not tipo:
        raise HTTPException(status_code=422, detail="Solo se aceptan fotos (JPG, PNG, WEBP) o documentos PDF.")
    r = SigemRespaldo(
        tenant_id=p.tenant_id, project_id=p.id, tarea_codigo=codigo, mes=mes,
        nombre=(archivo.filename or "respaldo")[-200:], tipo=tipo, tamano=len(contenido),
        latitud=latitud, longitud=longitud, subido_por_id=user.id, subido_por=user.full_name, contenido=contenido,
    )
    db.add(r)
    registrar(db, user, "Adjuntó un respaldo", f"{p.name} · «{r.nombre}»")
    db.commit()
    return {"id": r.id}


@router.get("/respaldos/{respaldo_id}")
def ver_respaldo(respaldo_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    r, _ = _respaldo_visible(db, user, respaldo_id)
    return Response(r.contenido, media_type=r.tipo, headers={"X-Content-Type-Options": "nosniff"})


@router.delete("/respaldos/{respaldo_id}", status_code=204)
def eliminar_respaldo(respaldo_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    r, p = _respaldo_visible(db, user, respaldo_id)
    if not _puede_registrar(user, p):
        raise HTTPException(status_code=403, detail="Solo el responsable del proyecto puede eliminar respaldos.")
    registrar(db, user, "Eliminó un respaldo", f"{p.name} · «{r.nombre}»")
    db.delete(r)
    db.commit()
    return Response(status_code=204)


# ----------------------------- Asignación del POA -----------------------------
# Secretario (y admin): asigna dirección. Director (de su dirección, y admin/secretario): asigna responsable operativo.

ROLES_ASIGNAN = ["admin", "secretario", "director"]


class AsignarResponsable(BaseModel):
    user_id: str


class AsignarDireccion(BaseModel):
    direccion: str


def _operativos(db: Session, tenant_id: str):
    return db.query(User).filter(
        User.tenant_id == tenant_id, User.role == "tecnico", User.is_active == True  # noqa: E712
    ).order_by(User.cargo).all()


@router.get("/asignacion")
def asignacion(db: Session = Depends(get_db), user: User = Depends(require_roles(ROLES_ASIGNAN))):
    proyectos = scope_projects(db.query(Project), user).order_by(Project.codigo_sigep).all()
    direcciones = sorted({
        u.direccion for u in db.query(User).filter(
            User.tenant_id == user.tenant_id, User.role.in_(["director", "tecnico"]), User.is_active == True  # noqa: E712
        ).all() if u.direccion
    })
    operativos = _operativos(db, user.tenant_id)
    if user.role == "director":
        operativos = [u for u in operativos if u.direccion == user.direccion]
    return {
        "puede_asignar_direccion": user.role in ("admin", "secretario"),
        "direcciones": direcciones,
        "responsables": [
            {"id": u.id, "cargo": u.cargo or u.full_name, "direccion": u.direccion, "username": u.username}
            for u in operativos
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


def _proyecto_asignable(db: Session, user: User, project_id: str) -> Project:
    p = scope_projects(db.query(Project), user).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Proyecto no encontrado.")
    return p


@router.patch("/proyectos/{project_id}/direccion")
def asignar_direccion(
    project_id: str, data: AsignarDireccion,
    db: Session = Depends(get_db), user: User = Depends(require_roles(["admin", "secretario"])),
):
    p = _proyecto_asignable(db, user, project_id)
    destino = next((u for u in _operativos(db, user.tenant_id) if u.direccion == data.direccion), None)
    if not destino:
        raise HTTPException(status_code=422, detail="Esa dirección todavía no tiene responsables operativos. Créelos primero.")
    p.direccion = data.direccion
    p.responsible_id = destino.id
    p.responsable_cargo = destino.cargo or destino.full_name
    registrar(db, user, "Asignó una dirección", f"{p.name} → {p.direccion} ({p.responsable_cargo})")
    db.commit()
    sigem_avisos.avisar(db, p.tenant_id, [destino], "SIGEM: le asignaron un proyecto", f"Ahora es responsable de: {p.name}")
    return {"id": p.id, "direccion": p.direccion, "responsable_id": destino.id, "responsable_cargo": p.responsable_cargo}


@router.patch("/proyectos/{project_id}/responsable")
def asignar_responsable(
    project_id: str, data: AsignarResponsable,
    db: Session = Depends(get_db), user: User = Depends(require_roles(ROLES_ASIGNAN)),
):
    p = _proyecto_asignable(db, user, project_id)
    u = next((x for x in _operativos(db, user.tenant_id) if x.id == data.user_id), None)
    if not u:
        raise HTTPException(status_code=422, detail="El responsable debe ser un usuario operativo activo.")
    if user.role == "director" and u.direccion != user.direccion:
        raise HTTPException(status_code=403, detail="Solo puede asignar responsables de su dirección.")
    p.responsible_id = u.id
    p.responsable_cargo = u.cargo or u.full_name
    p.direccion = u.direccion
    registrar(db, user, "Asignó un responsable", f"{p.name} → {p.responsable_cargo} ({u.full_name})")
    db.commit()
    sigem_avisos.avisar(db, p.tenant_id, [u], "SIGEM: le asignaron un proyecto", f"Ahora es responsable de: {p.name}")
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
    registrar(db, admin, "Importó un Excel", f"«{archivo.filename}»: {res.get('creados', 0)} nuevos, {res.get('actualizados', 0)} actualizados")
    db.commit()
    return res
