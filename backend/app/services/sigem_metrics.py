"""Cálculo de métricas SIGEM: avance financiero y físico (SGP), estados y curvas S."""
from collections import defaultdict
from typing import Any, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.project import Project, ProjectMonthlyProgress

MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
from app.core.config import settings
GESTION = settings.GESTION
UMBRAL_RUTA = 85.0
UMBRAL_RIESGO = 70.0

PERIODOS = [{"value": f"{GESTION}-{i + 1:02d}", "label": f"{m} {GESTION}"} for i, m in enumerate(MESES)]
_VALORES = [p["value"] for p in PERIODOS]
_PESO_ESTADO = {"critico": 0, "riesgo": 1, "ruta": 2, "sin_programacion": 3}


def periodo_label(periodo: str) -> str:
    for p in PERIODOS:
        if p["value"] == periodo:
            return p["label"]
    return periodo


def normalizar_corte(corte: Optional[str]) -> str:
    return corte if corte in _VALORES else _VALORES[-1]


def indice(ejecutado: float, programado: float) -> Optional[float]:
    return None if not programado else round(ejecutado / programado * 100.0, 1)


def estado_de(idx: Optional[float]) -> str:
    if idx is None:
        return "sin_programacion"
    if idx < UMBRAL_RIESGO:
        return "critico"
    if idx < UMBRAL_RUTA:
        return "riesgo"
    return "ruta"


def peor_estado(*estados: str) -> str:
    activos = [e for e in estados if e != "sin_programacion"]
    if not activos:
        return "sin_programacion"
    return min(activos, key=lambda e: _PESO_ESTADO[e])


def acumulados_por_proyecto(db: Session, project_ids: list[str], corte: str) -> dict[str, dict[str, float]]:
    if not project_ids:
        return {}
    rows = db.query(
        ProjectMonthlyProgress.project_id,
        func.coalesce(func.sum(ProjectMonthlyProgress.fin_programado), 0),
        func.coalesce(func.sum(ProjectMonthlyProgress.fin_ejecutado), 0),
        func.coalesce(func.sum(ProjectMonthlyProgress.tareas_programadas), 0),
        func.coalesce(func.sum(ProjectMonthlyProgress.tareas_ejecutadas), 0),
    ).filter(
        ProjectMonthlyProgress.project_id.in_(project_ids),
        ProjectMonthlyProgress.periodo <= corte,
    ).group_by(ProjectMonthlyProgress.project_id).all()
    return {
        r[0]: {"fp": float(r[1]), "fe": float(r[2]), "tp": int(r[3]), "te": int(r[4])}
        for r in rows
    }


def filas_proyectos(db: Session, proyectos: list[Project], corte: str) -> list[dict[str, Any]]:
    acum = acumulados_por_proyecto(db, [p.id for p in proyectos], corte)
    filas = []
    for p in proyectos:
        a = acum.get(p.id, {"fp": 0.0, "fe": 0.0, "tp": 0, "te": 0})
        vigente = float(p.presupuesto_vigente or 0)
        idx_fin = indice(a["fe"], a["fp"])
        idx_fis = indice(a["te"], a["tp"])
        e_fin, e_fis = estado_de(idx_fin), estado_de(idx_fis)
        filas.append({
            "id": p.id,
            "codigo_sigep": p.codigo_sigep or p.code,
            "nombre": p.name,
            "apertura_programatica": p.apertura_programatica,
            "direccion": p.direccion,
            "responsable_id": p.responsible_id,
            "responsable_cargo": p.responsable_cargo,
            "presupuesto_vigente": vigente,
            "fin_programado": a["fp"],
            "presupuesto_ejecutado": a["fe"],
            "fin_indice": idx_fin,
            "estado_fin": e_fin,
            "tareas_programadas_fecha": a["tp"],
            "tareas_programadas_gestion": int(p.tareas_programadas or 0),
            "tareas_ejecutadas": a["te"],
            "fis_indice": idx_fis,
            "estado_fis": e_fis,
            "estado": peor_estado(e_fin, e_fis),
        })
    return filas


def _suma(filas: list[dict[str, Any]]) -> dict[str, float]:
    return {
        "n": len(filas),
        "vigente": sum(f["presupuesto_vigente"] for f in filas),
        "fp": sum(f["fin_programado"] for f in filas),
        "fe": sum(f["presupuesto_ejecutado"] for f in filas),
        "tp": sum(f["tareas_programadas_fecha"] for f in filas),
        "tg": sum(f["tareas_programadas_gestion"] for f in filas),
        "te": sum(f["tareas_ejecutadas"] for f in filas),
    }


def resumen(filas: list[dict[str, Any]]) -> dict[str, Any]:
    s = _suma(filas)
    idx_fin = indice(s["fe"], s["fp"])
    idx_fis = indice(s["te"], s["tp"])
    vig = s["vigente"]
    return {
        "n_proyectos": int(s["n"]),
        "vigente": s["vigente"],
        "fin": {
            "programado": s["fp"],
            "ejecutado": s["fe"],
            "programado_pct_vigente": indice(s["fp"], vig),
            "ejecutado_pct_vigente": indice(s["fe"], vig),
            "indice": idx_fin,
            "estado": estado_de(idx_fin),
        },
        "fisico": {
            "programadas_fecha": int(s["tp"]),
            "programadas_gestion": int(s["tg"]),
            "ejecutadas": int(s["te"]),
            "programado_pct_gestion": indice(s["tp"], s["tg"]),
            "ejecutado_pct_programado": idx_fis,
            "indice": idx_fis,
            "estado": estado_de(idx_fis),
        },
    }


def grupos(filas: list[dict[str, Any]], campo: str, subtitulo_tipo: str) -> list[dict[str, Any]]:
    """Agrupa por apertura_programatica | direccion | responsable_cargo; devuelve tarjetas de doble anillo."""
    buckets: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for f in filas:
        buckets[f[campo] or "Sin asignar"].append(f)
    out = []
    for clave in sorted(buckets):
        items = buckets[clave]
        s = _suma(items)
        idx_fin = indice(s["fe"], s["fp"])
        idx_fis = indice(s["te"], s["tp"])
        if subtitulo_tipo == "responsable":
            dirs = sorted({i["direccion"] for i in items if i["direccion"]})
            tipo = " / ".join(dirs) if dirs else "Responsable"
        else:
            tipo = subtitulo_tipo
        out.append({
            "clave": clave,
            "titulo": clave,
            "tipo": tipo,
            "n": int(s["n"]),
            "vigente": s["vigente"],
            "fin_indice": idx_fin,
            "fin_estado": estado_de(idx_fin),
            "tareas_ejecutadas": int(s["te"]),
            "tareas_programadas": int(s["tp"]),
            "fis_indice": idx_fis,
            "fis_estado": estado_de(idx_fis),
        })
    return out


def curvas(db: Session, project_ids: list[str], corte: str, vigente: float, tareas_gestion: int) -> dict[str, list[dict[str, Any]]]:
    """Curva S acumulada (% del vigente / % de tareas de la gestión): programado y ejecutado hasta el corte."""
    mensual: dict[str, list[float]] = {v: [0.0, 0.0, 0.0, 0.0] for v in _VALORES}
    if project_ids:
        rows = db.query(
            ProjectMonthlyProgress.periodo,
            func.coalesce(func.sum(ProjectMonthlyProgress.fin_programado), 0),
            func.coalesce(func.sum(ProjectMonthlyProgress.fin_ejecutado), 0),
            func.coalesce(func.sum(ProjectMonthlyProgress.tareas_programadas), 0),
            func.coalesce(func.sum(ProjectMonthlyProgress.tareas_ejecutadas), 0),
        ).filter(ProjectMonthlyProgress.project_id.in_(project_ids)).group_by(ProjectMonthlyProgress.periodo).all()
        for r in rows:
            if r[0] in mensual:
                mensual[r[0]] = [float(r[1]), float(r[2]), float(r[3]), float(r[4])]
    fin, fis = [], []
    acc = [0.0, 0.0, 0.0, 0.0]
    for i, v in enumerate(_VALORES):
        acc = [acc[k] + mensual[v][k] for k in range(4)]
        visible = v <= corte
        fin.append({
            "periodo": v, "label": MESES[i],
            "programado": indice(acc[0], vigente) or 0.0,
            "ejecutado": (indice(acc[1], vigente) or 0.0) if visible else None,
        })
        fis.append({
            "periodo": v, "label": MESES[i],
            "programado": indice(acc[2], tareas_gestion) or 0.0,
            "ejecutado": (indice(acc[3], tareas_gestion) or 0.0) if visible else None,
        })
    return {"fin": fin, "fisico": fis}


def alertas(filas: list[dict[str, Any]], corte: str) -> list[dict[str, Any]]:
    """Proyectos con alertas (rojo/amarillo, tareas vencidas, saldo sin devengar en el 4.º trimestre)."""
    cuarto_trimestre = corte >= f"{GESTION}-10"
    out = []
    for f in filas:
        motivos = []
        for etiqueta, idx, est in (("Ejecución financiera", f["fin_indice"], f["estado_fin"]),
                                   ("Avance físico", f["fis_indice"], f["estado_fis"])):
            fem = etiqueta == "Ejecución financiera"
            if est == "critico":
                nivel, txt = "critico", ("crítica" if fem else "crítico")
            elif est == "riesgo":
                nivel, txt = "riesgo", "en riesgo"
            else:
                continue
            detalle = ""
            if etiqueta == "Ejecución financiera":
                detalle = f" (Bs {f['presupuesto_ejecutado']:,.0f} de Bs {f['fin_programado']:,.0f} programado a la fecha)".replace(",", ".")
            motivos.append({"nivel": nivel, "texto": f"{etiqueta} {txt}: índice {str(idx).replace('.', ',')} %{detalle}"})
        vencidas = f["tareas_programadas_fecha"] - f["tareas_ejecutadas"]
        if vencidas > 0:
            motivos.append({"nivel": "critico" if f["estado_fis"] == "critico" else "riesgo",
                            "texto": f"{vencidas} tarea(s) vencida(s) sin concluir"})
        if cuarto_trimestre and f["presupuesto_vigente"] > 0:
            saldo = (f["presupuesto_vigente"] - f["presupuesto_ejecutado"]) / f["presupuesto_vigente"] * 100
            if saldo >= 20:
                motivos.append({"nivel": "riesgo",
                                "texto": f"Saldo sin devengar de {saldo:.1f} % en el cuarto trimestre".replace(".", ",")})
        if f["estado"] in ("critico", "riesgo") or motivos:
            if not motivos:
                continue
            out.append({**f, "motivos": motivos})
    peso = {"critico": 0, "riesgo": 1, "ruta": 2, "sin_programacion": 3}
    out.sort(key=lambda a: (peso[a["estado"]], a["fin_indice"] if a["fin_indice"] is not None else 999))
    return out
