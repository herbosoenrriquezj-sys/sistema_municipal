"""Plantilla y carga masiva (Excel) de proyectos y avance mensual."""
from datetime import date
from io import BytesIO
from typing import Any, Dict, List

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.project import Project, ProjectMonthlyProgress
from app.models.strategic import StrategicArea
from app.models.user import User
from app.services.sigem_metrics import MESES

H_PROY = ["codigo_sigep", "nombre", "apertura_codigo", "apertura_nombre", "direccion", "responsable_usuario", "presupuesto_vigente"]
H_AV = ["codigo_sigep", "mes", "fin_programado", "fin_ejecutado", "tareas_programadas", "tareas_ejecutadas"]


def plantilla_xlsx() -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Proyectos"
    ws.append(H_PROY)
    ws.append(["001-0000-001", "Ejemplo: Funcionamiento del Concejo", "001", "Funcionamiento Concejo", "Dirección Administrativa", "usuario.responsable", 120000])
    av = wb.create_sheet("Avance mensual")
    av.append(H_AV)
    av.append(["001-0000-001", 1, 10000, 9000, 1, 1])
    av.append(["001-0000-001", 2, 10000, 10000, 0, 0])
    ayuda = wb.create_sheet("Instrucciones")
    for linea in [
        "HOJA 'Proyectos': una fila por proyecto o actividad (codigo_sigep único).",
        "responsable_usuario: nombre de usuario ya creado en Asignación (ej. op.obras).",
        "presupuesto_vigente: monto en Bs, solo números.",
        "HOJA 'Avance mensual': una fila por proyecto y mes, con los valores DEL MES (no acumulados).",
        f"mes: número 1 a 12 ({', '.join(f'{i + 1}={m}' for i, m in enumerate(MESES))}) de la gestión {settings.GESTION}.",
        "fin_programado / fin_ejecutado: Bs del mes. tareas_programadas / tareas_ejecutadas: cantidad del mes.",
        "Borre las filas de ejemplo antes de cargar. Si un código ya existe, se actualiza.",
    ]:
        ayuda.append([linea])
    fill = PatternFill("solid", fgColor="111111")
    for sh in (ws, av):
        for c in sh[1]:
            c.font = Font(bold=True, color="FFFFFF")
            c.fill = fill
        for col in "ABCDEFG":
            sh.column_dimensions[col].width = 26
    ayuda.column_dimensions["A"].width = 110
    out = BytesIO()
    wb.save(out)
    return out.getvalue()


def _num(v: Any) -> float:
    if v in (None, ""):
        return 0.0
    if isinstance(v, str):
        v = v.strip().replace(" ", "").replace("Bs", "")
        if "," in v and "." in v:
            v = v.replace(".", "").replace(",", ".")
        elif "," in v:
            v = v.replace(",", ".")
    return float(v)


def _filas(ws) -> List[tuple]:
    rows = list(ws.iter_rows(values_only=True))
    return [r for r in rows[1:] if any(c not in (None, "") for c in r)]


def importar(db: Session, tenant_id: str, contenido: bytes) -> Dict[str, Any]:
    try:
        wb = load_workbook(BytesIO(contenido), data_only=True)
    except Exception:
        return {"ok": False, "errores": ["El archivo no es un Excel (.xlsx) válido."]}
    if "Proyectos" not in wb.sheetnames:
        return {"ok": False, "errores": ["Falta la hoja 'Proyectos'. Descargue la plantilla y úsela."]}

    errores: List[str] = []
    usuarios = {u.username: u for u in db.query(User).filter(User.tenant_id == tenant_id, User.username != None).all()}  # noqa: E711
    proyectos: Dict[str, Dict[str, Any]] = {}

    for n, r in enumerate(_filas(wb["Proyectos"]), start=2):
        r = list(r) + [None] * (len(H_PROY) - len(r))
        cod, nombre, ap_cod, ap_nom, direccion, resp, vig = r[:7]
        cod = str(cod or "").strip()
        if not cod or not nombre:
            errores.append(f"Proyectos fila {n}: faltan codigo_sigep o nombre.")
            continue
        if cod in proyectos:
            errores.append(f"Proyectos fila {n}: código repetido '{cod}'.")
            continue
        resp = str(resp or "").strip().lower()
        if resp not in usuarios:
            errores.append(f"Proyectos fila {n}: el usuario responsable '{resp}' no existe (créelo en Asignación).")
            continue
        try:
            vigente = _num(vig)
        except ValueError:
            errores.append(f"Proyectos fila {n}: presupuesto_vigente no es un número.")
            continue
        proyectos[cod] = dict(nombre=str(nombre).strip(), ap_cod=str(ap_cod or "S/A").strip(), ap_nom=str(ap_nom or "Sin apertura").strip(),
                              direccion=(str(direccion).strip() if direccion else None), resp=usuarios[resp], vigente=vigente, meses={})

    if "Avance mensual" in wb.sheetnames:
        for n, r in enumerate(_filas(wb["Avance mensual"]), start=2):
            r = list(r) + [None] * (len(H_AV) - len(r))
            cod = str(r[0] or "").strip()
            if cod not in proyectos:
                errores.append(f"Avance mensual fila {n}: el código '{cod}' no está en la hoja Proyectos.")
                continue
            try:
                mes = int(_num(r[1]))
                vals = [_num(x) for x in r[2:6]]
            except ValueError:
                errores.append(f"Avance mensual fila {n}: valores no numéricos.")
                continue
            if not 1 <= mes <= 12:
                errores.append(f"Avance mensual fila {n}: mes debe estar entre 1 y 12.")
                continue
            proyectos[cod]["meses"][mes] = vals

    if errores:
        return {"ok": False, "errores": errores[:60], "total_errores": len(errores)}
    if not proyectos:
        return {"ok": False, "errores": ["La hoja Proyectos no tiene filas."]}

    areas = {a.code: a for a in db.query(StrategicArea).filter(StrategicArea.tenant_id == tenant_id).all()}
    existentes = {p.codigo_sigep: p for p in db.query(Project).filter(Project.tenant_id == tenant_id).all()}
    g = settings.GESTION
    creados = actualizados = 0
    for cod, d in proyectos.items():
        ac = f"AP-{d['ap_cod']}"
        if ac not in areas:
            a = StrategicArea(tenant_id=tenant_id, code=ac, name=f"{d['ap_cod']} · {d['ap_nom']}",
                              description="Apertura programática", weight_percentage=0, order_index=len(areas) + 1)
            db.add(a)
            db.flush()
            areas[ac] = a
        p = existentes.get(cod)
        if p is None:
            p = Project(tenant_id=tenant_id, strategic_area_id=areas[ac].id, responsible_id=d["resp"].id, code=cod, codigo_sigep=cod,
                        name=d["nombre"], budget_allocated=d["vigente"], start_date_planned=date(g, 1, 1),
                        end_date_planned=date(g, 12, 31), status="in_execution", funding_source="SIGEP",
                        location_name=f"Municipio de {settings.MUNICIPIO_NOMBRE}")
            db.add(p)
            creados += 1
        else:
            actualizados += 1
        p.name = d["nombre"]
        p.strategic_area_id = areas[ac].id
        p.responsible_id = d["resp"].id
        p.responsable_cargo = d["resp"].cargo
        p.direccion = d["direccion"] or d["resp"].direccion
        p.apertura_programatica = f"{d['ap_cod']} · {d['ap_nom']}"
        p.presupuesto_vigente = d["vigente"]
        p.budget_allocated = d["vigente"]
        db.flush()
        if d["meses"]:
            db.query(ProjectMonthlyProgress).filter(ProjectMonthlyProgress.project_id == p.id).delete()
            for mes, (fp, fe, tp, te) in sorted(d["meses"].items()):
                db.add(ProjectMonthlyProgress(tenant_id=tenant_id, project_id=p.id, periodo=f"{g}-{mes:02d}",
                                              fin_programado=fp, fin_ejecutado=fe, tareas_programadas=int(tp), tareas_ejecutadas=int(te)))
            p.presupuesto_ejecutado = sum(v[1] for v in d["meses"].values())
            p.tareas_programadas = int(sum(v[2] for v in d["meses"].values()))
            p.tareas_ejecutadas = int(sum(v[3] for v in d["meses"].values()))
            p.periodo_corte = f"{MESES[max(d['meses']) - 1]} {g}"
    db.commit()
    return {"ok": True, "creados": creados, "actualizados": actualizados, "total": len(proyectos)}
