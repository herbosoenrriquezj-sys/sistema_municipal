"""Informes descargables (PDF, Excel y presentación) con los mismos datos del tablero."""
from datetime import datetime, timedelta, timezone
from io import BytesIO
from xml.sax.saxutils import escape

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE
from pptx.util import Inches, Pt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.config import settings
from app.services import sigem_metrics as m

NOTA = ("El presupuesto vigente y el ejecutado del año vienen del POA. El reparto mes por mes y las tareas "
        "físicas pueden ser estimaciones; verifíquelos antes de usar este documento como informe oficial.")
ESTADOS = {"critico": "Crítico", "riesgo": "En riesgo", "ruta": "En ruta", "sin_programacion": "Sin programación"}
COLORES = {"critico": "D9261C", "riesgo": "E8860C", "ruta": "138A3E", "sin_programacion": "9A9893"}

COLS_GRUPO = ["Nombre", "Proyectos", "Vigente (Bs)", "% financiero", "Tareas realizadas", "% físico", "Estado"]
COLS_PROYECTO = ["Código", "Proyecto o actividad", "Dirección", "Responsable", "Vigente (Bs)", "Ejecutado (Bs)",
                 "% financiero", "Tareas", "Estado"]


def _num(v) -> str:
    return f"{v:,.0f}".replace(",", ".")


def _pct(v) -> str:
    return "—" if v is None else f"{v:.1f} %".replace(".", ",")


def preparar(filas: list, corte: str, alcance: str, municipio: dict) -> dict:
    res = m.resumen(filas)
    alertas = m.alertas(filas, corte)
    ahora = datetime.now(timezone.utc) - timedelta(hours=4)  # hora de Bolivia
    return {
        "municipio": municipio["institucion"],
        "firmas": [municipio["firma_elaborado"], municipio["firma_aprobado"]],
        "gestion": settings.GESTION,
        "corte": m.periodo_label(corte),
        "alcance": alcance,
        "generado": ahora.strftime("%d/%m/%Y %H:%M"),
        "resumen": [
            ("Proyectos y actividades", _num(res["n_proyectos"])),
            ("Presupuesto vigente", f"Bs {_num(res['vigente'])}"),
            ("Programado a la fecha", f"Bs {_num(res['fin']['programado'])}"),
            ("Ejecutado a la fecha", f"Bs {_num(res['fin']['ejecutado'])}"),
            ("Ejecución sobre el vigente", _pct(res["fin"]["ejecutado_pct_vigente"])),
            ("Ejecución sobre lo programado", _pct(res["fin"]["indice"])),
            ("Tareas realizadas / programadas a la fecha",
             f"{_num(res['fisico']['ejecutadas'])} de {_num(res['fisico']['programadas_fecha'])}"),
            ("Avance físico", _pct(res["fisico"]["indice"])),
        ],
        "direcciones": m.grupos(filas, "direccion", "Dirección"),
        "aperturas": m.grupos(filas, "apertura_programatica", "Apertura programática"),
        "proyectos": filas,
        "alertas": alertas,
    }


# ----------------------------------- Excel -----------------------------------

def excel(d: dict) -> bytes:
    wb = Workbook()
    blanco = Font(bold=True, color="FFFFFF")
    negro = PatternFill("solid", fgColor="111111")

    def escribir(ws, fila, valores):
        for col, v in enumerate(valores, 1):
            c = ws.cell(row=fila, column=col, value=v)
            if isinstance(v, str):
                c.data_type = "s"  # un nombre que empiece con "=" no debe ejecutarse como fórmula
            c.alignment = Alignment(vertical="top", wrap_text=True)

    def tabla(ws, inicio, cabecera, filas, anchos, formatos=None, estados=None):
        escribir(ws, inicio, cabecera)
        for col in range(1, len(cabecera) + 1):
            c = ws.cell(row=inicio, column=col)
            c.font, c.fill = blanco, negro
        for i, fila in enumerate(filas):
            n = inicio + 1 + i
            escribir(ws, n, fila)
            for col, formato in (formatos or {}).items():
                ws.cell(row=n, column=col).number_format = formato
            if estados:
                c = ws.cell(row=n, column=len(cabecera))
                c.fill, c.font = PatternFill("solid", fgColor=COLORES[estados[i]]), blanco
        for col, ancho in enumerate(anchos, 1):
            ws.column_dimensions[get_column_letter(col)].width = ancho

    ws = wb.active
    ws.title = "Resumen"
    for i, texto in enumerate([d["municipio"], f"Informe de avance · Gestión {d['gestion']}",
                               f"Corte al {d['corte']} · {d['alcance']}", f"Generado el {d['generado']}"], 1):
        ws.cell(row=i, column=1, value=texto).font = Font(bold=i < 3, size=14 if i == 1 else 11)
    tabla(ws, 6, ["Indicador", "Valor"], [list(x) for x in d["resumen"]], [44, 26])
    ws.cell(row=8 + len(d["resumen"]), column=1, value=NOTA).font = Font(italic=True, size=9)

    pct = '0.0" %"'
    for titulo, grupos in (("Por dirección", d["direcciones"]), ("Por apertura", d["aperturas"])):
        ws = wb.create_sheet(titulo)
        tabla(ws, 1, COLS_GRUPO,
              [[g["titulo"], g["n"], g["vigente"], g["fin_indice"],
                f"{g['tareas_ejecutadas']} de {g['tareas_programadas']}", g["fis_indice"], ESTADOS[g["fin_estado"]]]
               for g in grupos],
              [48, 11, 16, 13, 17, 11, 17], {3: "#,##0", 4: pct, 6: pct}, [g["fin_estado"] for g in grupos])
        ws.freeze_panes = "A2"

    ws = wb.create_sheet("Proyectos")
    tabla(ws, 1, COLS_PROYECTO,
          [[p["codigo_sigep"], p["nombre"], p["direccion"], p["responsable_cargo"], p["presupuesto_vigente"],
            p["presupuesto_ejecutado"], p["fin_indice"],
            f"{p['tareas_ejecutadas']} de {p['tareas_programadas_fecha']}", ESTADOS[p["estado"]]] for p in d["proyectos"]],
          [20, 55, 28, 28, 15, 15, 13, 11, 17], {5: "#,##0", 6: "#,##0", 7: pct}, [p["estado"] for p in d["proyectos"]])
    ws.freeze_panes = "C2"
    ws.auto_filter.ref = ws.dimensions

    ws = wb.create_sheet("Alertas")
    tabla(ws, 1, ["Código", "Proyecto o actividad", "Responsable", "Motivos", "Estado"],
          [[a["codigo_sigep"], a["nombre"], a["responsable_cargo"], "\n".join(x["texto"] for x in a["motivos"]),
            ESTADOS[a["estado"]]] for a in d["alertas"]],
          [20, 50, 28, 75, 17], estados=[a["estado"] for a in d["alertas"]])
    ws.freeze_panes = "A2"

    for ws in wb.worksheets:
        ws.page_setup.orientation = "landscape"
        ws.page_setup.fitToHeight = 0
        ws.sheet_properties.pageSetUpPr.fitToPage = True

    salida = BytesIO()
    wb.save(salida)
    return salida.getvalue()


# ----------------------------------- PDF -----------------------------------

def pdf(d: dict) -> bytes:
    salida = BytesIO()
    doc = SimpleDocTemplate(salida, pagesize=landscape(A4), leftMargin=12 * mm, rightMargin=12 * mm,
                            topMargin=12 * mm, bottomMargin=15 * mm, title=f"Informe de avance · {d['corte']}")
    est = getSampleStyleSheet()
    celda = est["BodyText"].clone("celda", fontSize=7.5, leading=9)
    cab = celda.clone("cab", textColor=colors.white, fontName="Helvetica-Bold")
    chico = celda.clone("chico", textColor=colors.HexColor("#6B6964"))
    p = lambda v, s=celda: Paragraph(escape(str(v if v is not None else "—")), s)

    def tabla(cabecera, filas, anchos, estados=None):
        t = Table([[p(c, cab) for c in cabecera]] + [[p(v) for v in f] for f in filas],
                  colWidths=[a * mm for a in anchos], repeatRows=1, hAlign="LEFT")
        estilo = [
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#111111")),
            ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#DAD7D1")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]
        for i, e in enumerate(estados or [], 1):
            estilo.append(("LINEBEFORE", (0, i), (0, i), 4, colors.HexColor("#" + COLORES[e])))
        t.setStyle(TableStyle(estilo))
        return t

    def titulo(texto):
        return Paragraph(escape(texto), est["Heading2"])

    def grupos(lista):
        return tabla(COLS_GRUPO,
                     [[g["titulo"], g["n"], _num(g["vigente"]), _pct(g["fin_indice"]),
                       f"{g['tareas_ejecutadas']} de {g['tareas_programadas']}", _pct(g["fis_indice"]),
                       ESTADOS[g["fin_estado"]]] for g in lista],
                     [95, 20, 32, 28, 32, 24, 28], [g["fin_estado"] for g in lista])

    partes = [
        Paragraph(escape(d["municipio"]), est["Title"]),
        Paragraph(escape(f"Informe de avance de proyectos · Gestión {d['gestion']}"), est["Heading3"]),
        p(f"Corte al {d['corte']} · {d['alcance']} · Generado el {d['generado']}", chico),
        titulo("Resumen"),
        tabla(["Indicador", "Valor"], d["resumen"], [80, 50]),
        titulo("Avance por dirección"),
        grupos(d["direcciones"]),
        titulo("Avance por apertura programática"),
        grupos(d["aperturas"]),
        titulo(f"Proyectos y actividades ({len(d['proyectos'])})"),
        tabla(COLS_PROYECTO,
              [[x["codigo_sigep"], x["nombre"], x["direccion"], x["responsable_cargo"], _num(x["presupuesto_vigente"]),
                _num(x["presupuesto_ejecutado"]), _pct(x["fin_indice"]),
                f"{x['tareas_ejecutadas']} de {x['tareas_programadas_fecha']}", ESTADOS[x["estado"]]]
               for x in d["proyectos"]],
              [35, 64, 33, 35, 22, 22, 17, 15, 21], [x["estado"] for x in d["proyectos"]]),
    ]
    if d["alertas"]:
        partes += [
            titulo(f"Alertas ({len(d['alertas'])})"),
            tabla(["Proyecto o actividad", "Responsable", "Motivos"],
                  [[a["nombre"], a["responsable_cargo"], "; ".join(x["texto"] for x in a["motivos"])] for a in d["alertas"]],
                  [85, 50, 130], [a["estado"] for a in d["alertas"]]),
        ]
    firmas = Table([["_______________________________", "_______________________________"], d["firmas"], ["Elaborado por", "Aprobado por"]],
                   colWidths=[100 * mm, 100 * mm])
    firmas.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER")]))
    partes.append(KeepTogether([Spacer(1, 6 * mm), p(NOTA, chico), Spacer(1, 18 * mm), firmas]))

    def pie(canvas, documento):
        canvas.setFont("Helvetica", 7)
        canvas.drawRightString(landscape(A4)[0] - 12 * mm, 8 * mm, f"SIGEM · Página {documento.page}")

    doc.build(partes, onFirstPage=pie, onLaterPages=pie)
    return salida.getvalue()


# ----------------------------------- Presentación -----------------------------------

def presentacion(d: dict) -> bytes:
    pres = Presentation()
    pres.slide_width, pres.slide_height = Inches(13.333), Inches(7.5)

    def diapositiva(titulo):
        s = pres.slides.add_slide(pres.slide_layouts[6])  # en blanco
        texto(s, titulo, 0.6, 0.35, 12.1, 0.9, 28, True)
        return s

    def texto(s, contenido, x, y, ancho, alto, tam, negrita=False, color="111111"):
        marco = s.shapes.add_textbox(Inches(x), Inches(y), Inches(ancho), Inches(alto)).text_frame
        marco.word_wrap = True
        marco.text = contenido
        for parrafo in marco.paragraphs:
            parrafo.font.size, parrafo.font.bold = Pt(tam), negrita
            parrafo.font.color.rgb = RGBColor.from_string(color)

    def tabla(s, cabecera, filas, anchos, estados=None):
        t = s.shapes.add_table(len(filas) + 1, len(cabecera), Inches(0.6), Inches(1.45),
                               Inches(sum(anchos)), Inches(0.4 * (len(filas) + 1))).table
        for j, ancho in enumerate(anchos):
            t.columns[j].width = Inches(ancho)
        for i, fila in enumerate([cabecera] + filas):
            for j, v in enumerate(fila):
                c = t.cell(i, j)
                c.text = str(v if v is not None else "—")
                fuente = c.text_frame.paragraphs[0].font
                fuente.size, fuente.bold = Pt(13), i == 0
                c.fill.solid()
                fondo = "111111" if i == 0 else "FFFFFF" if i % 2 else "F5F3EF"
                letra = "FFFFFF" if i == 0 else "111111"
                if estados and i > 0 and j == len(cabecera) - 1:
                    fondo, letra = COLORES[estados[i - 1]], "FFFFFF"
                c.fill.fore_color.rgb = RGBColor.from_string(fondo)
                fuente.color.rgb = RGBColor.from_string(letra)

    s = pres.slides.add_slide(pres.slide_layouts[6])
    texto(s, d["municipio"], 0.9, 1.9, 11.5, 1.6, 40, True)
    texto(s, f"Avance de proyectos · Gestión {d['gestion']}", 0.9, 3.6, 11.5, 0.7, 26)
    texto(s, f"Corte al {d['corte']} · {d['alcance']}", 0.9, 4.4, 11.5, 0.6, 18, color="6B6964")

    s = diapositiva("Resumen")
    tabla(s, ["Indicador", "Valor"], [list(x) for x in d["resumen"]], [6.5, 4.0])
    texto(s, NOTA, 0.6, 6.4, 12.1, 0.8, 12, color="6B6964")

    if d["direcciones"]:
        s = diapositiva("Avance financiero y físico por dirección")
        datos = CategoryChartData()
        datos.categories = [g["titulo"] for g in d["direcciones"]]
        datos.add_series("% de lo programado a la fecha", [g["fin_indice"] or 0 for g in d["direcciones"]])
        datos.add_series("% de tareas realizadas", [g["fis_indice"] or 0 for g in d["direcciones"]])
        grafico = s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.6), Inches(1.4),
                                     Inches(12.1), Inches(5.7), datos).chart
        grafico.has_legend, grafico.legend.include_in_layout = True, False
        grafico.font.size = Pt(13)
        grafico.plots[0].has_data_labels = True
        grafico.plots[0].data_labels.number_format = "0"
        grafico.plots[0].data_labels.number_format_is_linked = False

        s = diapositiva("Avance por dirección")
        tabla(s, ["Dirección", "Proyectos", "Vigente (Bs)", "% financiero", "% físico", "Estado"],
              [[g["titulo"], g["n"], _num(g["vigente"]), _pct(g["fin_indice"]), _pct(g["fis_indice"]), ESTADOS[g["fin_estado"]]]
               for g in d["direcciones"]],
              [4.4, 1.3, 2.0, 1.6, 1.4, 1.4], [g["fin_estado"] for g in d["direcciones"]])

    # Las alertas más importantes: primero las críticas y, dentro de ellas, las de más presupuesto
    orden = sorted(d["alertas"], key=lambda a: (a["estado"] != "critico", -a["presupuesto_vigente"]))[:10]
    if orden:
        s = diapositiva(f"Proyectos que necesitan atención ({len(orden)} de {len(d['alertas'])})")
        tabla(s, ["Proyecto o actividad", "Vigente (Bs)", "% financiero", "Estado"],
              [[a["nombre"][:75], _num(a["presupuesto_vigente"]), _pct(a["fin_indice"]), ESTADOS[a["estado"]]] for a in orden],
              [7.4, 1.8, 1.5, 1.4], [a["estado"] for a in orden])

    salida = BytesIO()
    pres.save(salida)
    return salida.getvalue()


FORMATOS = {
    "pdf": (pdf, "application/pdf"),
    "xlsx": (excel, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    "pptx": (presentacion, "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
}
