import random
import uuid
from datetime import date, datetime, timezone
from app.core.database import SessionLocal, engine, Base
import app.models
from app.core.security import get_password_hash
from app.models.tenant import Tenant
from app.models.user import User
from app.models.strategic import StrategicArea, StrategicObjective, Indicator
from app.models.project import Project, ProjectComponent, ProjectActivity, ActivityPlannedPeriod, ProjectMonthlyProgress
from app.models.tracking import ActivityProgressReport, ProgressEvidence
from app.models.change_control import ProjectBaseline

def seed_legacy():
    print("Iniciando creación de tablas y datos semilla para el SGP Municipal...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # 1. Crear Municipio (Tenant)
        tenant = db.query(Tenant).filter(Tenant.code == "MUN-SUCRE-01").first()
        if not tenant:
            tenant = Tenant(
                code="MUN-SUCRE-01",
                name="Gobierno Autónomo Municipal de Sucre",
                department_state="Chuquisaca",
                country="Bolivia",
                slug="sucre",
                subscription_tier="enterprise",
                settings_json={"threshold_green": 90.0, "threshold_yellow": 70.0}
            )
            db.add(tenant)
            db.flush()
            print(f"Tenant creado: {tenant.name} ({tenant.id})")

        # 2. Crear Usuarios con Roles
        default_password = get_password_hash("admin123")
        users_seed = [
            ("alcalde@sgp.gob", "Alcalde Municipal", "alcalde"),
            ("director.obras@sgp.gob", "Ing. Roberto Fernández (Director Obras)", "director_area"),
            ("responsable.obras@sgp.gob", "Arq. Carlos Méndez (Residente de Obra)", "responsable_proyecto"),
            ("supervisor.fiscal@sgp.gob", "Ing. Laura Vargas (Fiscal de Obras)", "supervisor_fiscal"),
            ("planificacion@sgp.gob", "Lic. Patricia Morales (Planificación)", "planificacion"),
        ]

        users_dict = {}
        for email, full_name, role in users_seed:
            user = db.query(User).filter(User.tenant_id == tenant.id, User.email == email).first()
            if not user:
                user = User(
                    tenant_id=tenant.id,
                    email=email,
                    password_hash=default_password,
                    full_name=full_name,
                    role=role
                )
                db.add(user)
                db.flush()
                print(f"Usuario creado: {email} | Rol: {role}")
            users_dict[role] = user

        # 3. Crear Áreas Estratégicas
        area_infra = db.query(StrategicArea).filter(StrategicArea.tenant_id == tenant.id, StrategicArea.code == "AE-01").first()
        if not area_infra:
            area_infra = StrategicArea(
                tenant_id=tenant.id,
                code="AE-01",
                name="Infraestructura Urbana y Obras Públicas",
                description="Desarrollo de vialidad, drenaje y equipamiento urbano.",
                weight_percentage=50.0,
                order_index=1
            )
            db.add(area_infra)
            db.flush()

        area_humano = db.query(StrategicArea).filter(StrategicArea.tenant_id == tenant.id, StrategicArea.code == "AE-02").first()
        if not area_humano:
            area_humano = StrategicArea(
                tenant_id=tenant.id,
                code="AE-02",
                name="Desarrollo Humano, Educación y Salud",
                description="Infraestructura escolar, postas de salud y bienestar social.",
                weight_percentage=50.0,
                order_index=2
            )
            db.add(area_humano)
            db.flush()

        # 4. Objetivos e Indicadores
        obj1 = db.query(StrategicObjective).filter(StrategicObjective.tenant_id == tenant.id, StrategicObjective.code == "OE-01.01").first()
        if not obj1:
            obj1 = StrategicObjective(
                tenant_id=tenant.id,
                area_id=area_infra.id,
                code="OE-01.01",
                description="Mejorar la conectividad vial urbana y accesibilidad barrial",
                target_year=2026
            )
            db.add(obj1)
            db.flush()

        ind1 = db.query(Indicator).filter(Indicator.tenant_id == tenant.id, Indicator.code == "IND-VIA-01").first()
        if not ind1:
            ind1 = Indicator(
                tenant_id=tenant.id,
                objective_id=obj1.id,
                code="IND-VIA-01",
                name="Metros lineales de vías pavimentadas y empedradas",
                unit_of_measure="Metros lineales",
                baseline_value=0.0,
                target_value=2500.0,
                frequency="monthly",
                calculation_type="automatic_projects",
                verification_source="Actas de recepción y planillas de medición técnica"
            )
            db.add(ind1)
            db.flush()

        # 5. Proyecto 1: Pavimentación Av. Integración (Proyecto en Ruta - Semáforo Verde)
        proj1 = db.query(Project).filter(Project.tenant_id == tenant.id, Project.code == "PRY-2026-OB-01").first()
        if not proj1:
            proj1 = Project(
                tenant_id=tenant.id,
                strategic_area_id=area_infra.id,
                indicator_id=ind1.id,
                responsible_id=users_dict["responsable_proyecto"].id,
                supervisor_id=users_dict["supervisor_fiscal"].id,
                code="PRY-2026-OB-01",
                name="Pavimentación y Drenaje Pluvial Avenida Marcelo Quiroga Santa Cruz",
                description="Pavimentación rígida y obras de drenaje pluvial en el corredor troncal norte.",
                location_name="Distrito 2, Zona Hospital Universitario",
                latitude=-19.0280,
                longitude=-65.2630,
                budget_allocated=1850000.00,
                funding_source="Recursos Propios (IDH)",
                start_date_planned=date(2026, 1, 10),
                end_date_planned=date(2026, 8, 30),
                status="in_execution",
                baseline_frozen_at=datetime.now(timezone.utc)
            )
            db.add(proj1)
            db.flush()

            # Componente 1: Movimiento de Tierras (30%)
            c1 = ProjectComponent(tenant_id=tenant.id, project_id=proj1.id, code="C-01", name="Movimiento de tierras y subrasante", weight_percentage=30.0, order_index=1)
            # Componente 2: Pavimento Rígido (50%)
            c2 = ProjectComponent(tenant_id=tenant.id, project_id=proj1.id, code="C-02", name="Pavimentación con losas de hormigón", weight_percentage=50.0, order_index=2)
            # Componente 3: Drenaje y Señalización (20%)
            c3 = ProjectComponent(tenant_id=tenant.id, project_id=proj1.id, code="C-03", name="Cunetas de drenaje y señalización", weight_percentage=20.0, order_index=3)
            db.add_all([c1, c2, c3])
            db.flush()

            # Actividades para C1
            a1 = ProjectActivity(
                tenant_id=tenant.id, component_id=c1.id, code="ACT-01.01",
                name="Excavación y nivelación de plataforma", unit_of_measure="m3",
                total_target_quantity=4500.0, weight_percentage=100.0,
                start_date=date(2026, 1, 15), end_date=date(2026, 3, 15), order_index=1
            )
            db.add(a1)
            db.flush()

            # Programación para a1 (Meses 1, 2)
            db.add(ActivityPlannedPeriod(tenant_id=tenant.id, activity_id=a1.id, period_date=date(2026, 1, 1), planned_quantity=2000.0, planned_budget=150000.0))
            db.add(ActivityPlannedPeriod(tenant_id=tenant.id, activity_id=a1.id, period_date=date(2026, 2, 1), planned_quantity=2500.0, planned_budget=180000.0))

            # Reporte de avance real para a1 (aprobado por supervisor con 95% de cumplimiento)
            r1 = ActivityProgressReport(
                tenant_id=tenant.id, activity_id=a1.id, period_date=date(2026, 1, 1),
                quantity_executed=1950.0, reported_by_id=users_dict["responsable_proyecto"].id,
                supervisor_status="approved", supervisor_id=users_dict["supervisor_fiscal"].id,
                supervisor_reviewed_at=datetime.now(timezone.utc), supervisor_comments="Avance verificado en inspección visual y topográfica conforme a especificaciones."
            )
            db.add(r1)
            db.flush()

            # Evidencia fotográfica
            ev1 = ProgressEvidence(
                tenant_id=tenant.id, report_id=r1.id,
                file_name="inspeccion_maquinaria_sector_a.jpg",
                file_url="https://images.unsplash.com/photo-1541888946425-d0fbb186156f?w=800",
                file_type="image/jpeg", file_size_bytes=2450000,
                latitude=-19.0280, longitude=-65.2630,
                captured_at=datetime.now(timezone.utc),
                description="Equipo pesado realizando corte y perfilado en Av. Marcelo Quiroga Santa Cruz"
            )
            db.add(ev1)

        # 6. Proyecto 2: Construcción Centro de Salud Lajastambo (Semáforo Rojo)
        proj2 = db.query(Project).filter(Project.tenant_id == tenant.id, Project.code == "PRY-2026-ED-02").first()
        if not proj2:
            proj2 = Project(
                tenant_id=tenant.id,
                strategic_area_id=area_humano.id,
                responsible_id=users_dict["responsable_proyecto"].id,
                supervisor_id=users_dict["supervisor_fiscal"].id,
                code="PRY-2026-ED-02",
                name="Construcción Centro de Salud Integral Lajastambo Distrito 3",
                description="Construcción de infraestructura médica de primer nivel con sala de partos.",
                location_name="Distrito 3, Zona Lajastambo",
                latitude=-19.0065,
                longitude=-65.2890,
                budget_allocated=2400000.00,
                funding_source="Tesoro General de la Nación (TGN)",
                start_date_planned=date(2026, 2, 1),
                end_date_planned=date(2026, 11, 30),
                status="in_execution",
                baseline_frozen_at=datetime.now(timezone.utc)
            )
            db.add(proj2)
            db.flush()

            c2_1 = ProjectComponent(tenant_id=tenant.id, project_id=proj2.id, code="C-01", name="Fundaciones y estructura de hormigón", weight_percentage=50.0, order_index=1)
            c2_2 = ProjectComponent(tenant_id=tenant.id, project_id=proj2.id, code="C-02", name="Obra gruesa e instalaciones", weight_percentage=50.0, order_index=2)
            db.add_all([c2_1, c2_2])
            db.flush()

            a2_1 = ProjectActivity(
                tenant_id=tenant.id, component_id=c2_1.id, code="ACT-01.01",
                name="Vaciado de zapatas y columnas primer piso", unit_of_measure="m3",
                total_target_quantity=300.0, weight_percentage=100.0,
                start_date=date(2026, 2, 5), end_date=date(2026, 4, 30), order_index=1
            )
            db.add(a2_1)
            db.flush()

            # Meta programada 150 m3 para mes 1, pero solo ejecutaron 30 m3 (atraso crítico < 70%)
            db.add(ActivityPlannedPeriod(tenant_id=tenant.id, activity_id=a2_1.id, period_date=date(2026, 2, 1), planned_quantity=150.0, planned_budget=400000.0))
            r2 = ActivityProgressReport(
                tenant_id=tenant.id, activity_id=a2_1.id, period_date=date(2026, 2, 1),
                quantity_executed=35.0, reported_by_id=users_dict["responsable_proyecto"].id,
                supervisor_status="approved", supervisor_id=users_dict["supervisor_fiscal"].id,
                supervisor_reviewed_at=datetime.now(timezone.utc), supervisor_comments="Atraso severo por lluvias e incumplimiento en la provisión de fierro corrugado."
            )
            db.add(r2)

        # 7. Proyecto 3: Casco Histórico Plaza 25 de Mayo (Semáforo Verde - 97%)
        proj3 = db.query(Project).filter(Project.tenant_id == tenant.id, Project.code == "PRY-2026-CH-03").first()
        if not proj3:
            proj3 = Project(
                tenant_id=tenant.id,
                strategic_area_id=area_infra.id,
                responsible_id=users_dict["responsable_proyecto"].id,
                supervisor_id=users_dict["supervisor_fiscal"].id,
                code="PRY-2026-CH-03",
                name="Restauración y Puesta en Valor Casco Histórico - Plaza 25 de Mayo",
                description="Restauración de aceras patrimoniales, iluminación arquitectónica LED y revitalización urbana.",
                location_name="Distrito 1, Centro Histórico - Plaza 25 de Mayo",
                latitude=-19.0483,
                longitude=-65.2602,
                budget_allocated=1250000.00,
                funding_source="Recursos Propios (IDH)",
                start_date_planned=date(2026, 1, 5),
                end_date_planned=date(2026, 9, 15),
                status="in_execution",
                baseline_frozen_at=datetime.now(timezone.utc)
            )
            db.add(proj3)
            db.flush()

            c3_1 = ProjectComponent(tenant_id=tenant.id, project_id=proj3.id, code="C-01", name="Tratamiento de aceras y fachadas patrimoniales", weight_percentage=60.0, order_index=1)
            c3_2 = ProjectComponent(tenant_id=tenant.id, project_id=proj3.id, code="C-02", name="Iluminación escénica y cableado subterráneo", weight_percentage=40.0, order_index=2)
            db.add_all([c3_1, c3_2])
            db.flush()

            a3_1 = ProjectActivity(
                tenant_id=tenant.id, component_id=c3_1.id, code="ACT-01.01",
                name="Desmontaje de baldosas y reposición de pavimento colonial", unit_of_measure="m2",
                total_target_quantity=1800.0, weight_percentage=100.0,
                start_date=date(2026, 1, 10), end_date=date(2026, 4, 30), order_index=1
            )
            db.add(a3_1)
            db.flush()

            db.add(ActivityPlannedPeriod(tenant_id=tenant.id, activity_id=a3_1.id, period_date=date(2026, 1, 1), planned_quantity=600.0, planned_budget=200000.0))
            r3 = ActivityProgressReport(
                tenant_id=tenant.id, activity_id=a3_1.id, period_date=date(2026, 1, 1),
                quantity_executed=580.0, reported_by_id=users_dict["responsable_proyecto"].id,
                supervisor_status="approved", supervisor_id=users_dict["supervisor_fiscal"].id,
                supervisor_reviewed_at=datetime.now(timezone.utc), supervisor_comments="Alineamiento y cantería colonial en perfecto estado según catálogo patrimonial."
            )
            db.add(r3)
            db.flush()

            ev3 = ProgressEvidence(
                tenant_id=tenant.id, report_id=r3.id,
                file_name="restauracion_plaza_25_mayo.jpg",
                file_url="https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800",
                file_type="image/jpeg", file_size_bytes=1900000,
                latitude=-19.0483, longitude=-65.2602,
                captured_at=datetime.now(timezone.utc),
                description="Trabajos de calzada y acera patrimonial frente a la Casa de la Libertad"
            )
            db.add(ev3)

        # 8. Proyecto 4: UE San Juanillo (Semáforo Amarillo - 77%)
        proj4 = db.query(Project).filter(Project.tenant_id == tenant.id, Project.code == "PRY-2026-ED-04").first()
        if not proj4:
            proj4 = Project(
                tenant_id=tenant.id,
                strategic_area_id=area_humano.id,
                responsible_id=users_dict["responsable_proyecto"].id,
                supervisor_id=users_dict["supervisor_fiscal"].id,
                code="PRY-2026-ED-04",
                name="Construcción Módulos Aulas y Coliseo Unidad Educativa San Juanillo",
                description="Infraestructura educativa de 8 aulas modernas, batería sanitaria y tinglado polideportivo.",
                location_name="Distrito 5, Barrio San Juanillo",
                latitude=-19.0345,
                longitude=-65.2490,
                budget_allocated=1890000.00,
                funding_source="Recursos Específicos Municipales",
                start_date_planned=date(2026, 2, 10),
                end_date_planned=date(2026, 10, 20),
                status="in_execution",
                baseline_frozen_at=datetime.now(timezone.utc)
            )
            db.add(proj4)
            db.flush()

            c4_1 = ProjectComponent(tenant_id=tenant.id, project_id=proj4.id, code="C-01", name="Bloque pedagógico de dos plantas", weight_percentage=60.0, order_index=1)
            c4_2 = ProjectComponent(tenant_id=tenant.id, project_id=proj4.id, code="C-02", name="Cubierta metálica tinglado y graderías", weight_percentage=40.0, order_index=2)
            db.add_all([c4_1, c4_2])
            db.flush()

            a4_1 = ProjectActivity(
                tenant_id=tenant.id, component_id=c4_1.id, code="ACT-01.01",
                name="Estructuras de hormigón armado y zapatas aisladas", unit_of_measure="m3",
                total_target_quantity=220.0, weight_percentage=100.0,
                start_date=date(2026, 2, 15), end_date=date(2026, 5, 30), order_index=1
            )
            db.add(a4_1)
            db.flush()

            db.add(ActivityPlannedPeriod(tenant_id=tenant.id, activity_id=a4_1.id, period_date=date(2026, 2, 1), planned_quantity=80.0, planned_budget=250000.0))
            r4 = ActivityProgressReport(
                tenant_id=tenant.id, activity_id=a4_1.id, period_date=date(2026, 2, 1),
                quantity_executed=62.0, reported_by_id=users_dict["responsable_proyecto"].id,
                supervisor_status="approved", supervisor_id=users_dict["supervisor_fiscal"].id,
                supervisor_reviewed_at=datetime.now(timezone.utc), supervisor_comments="Ligero retraso en armado de encofrados por abastecimiento de madera."
            )
            db.add(r4)

        db.commit()
        print("\n ¡Datos Semilla insertados exitosamente!")
        print("\n Credenciales de Acceso para Pruebas:")
        print("  * Alcalde:             alcalde@sgp.gob          / admin123")
        print("  * Director de Área:    director.obras@sgp.gob   / admin123")
        print("  * Responsable Obra:    responsable.obras@sgp.gob / admin123")
        print("  * Supervisor Fiscal:   supervisor.fiscal@sgp.gob / admin123")
        print("  * Planificación:       planificacion@sgp.gob    / admin123")

    except Exception as e:
        db.rollback()
        print(f"Error cargando seed: {e}")
        raise e
    finally:
        db.close()


# =====================================================================================
#  SIGEM · GAM de Yamparáez · Gestión 2025
# =====================================================================================
SIGEM_PASSWORD = "sigem2025"  # prototipo: en producción el administrador asigna contraseñas personales

DIR_DPDH = "Planificación y Des. Humano"
DIR_DPRN = "Des. Productivo y RRNN"
DIR_DOP = "Obras Públicas y Servicios"
DIR_DAF = "Administrativa Financiera"

# (username, nombre completo, rol, dirección, cargo)
SIGEM_USERS = [
    ("alcalde", "Alcalde Municipal", "alcalde", None, "Alcalde Municipal"),
    ("secretario", "Secretario Municipal", "secretario", None, "Secretario Municipal"),
    ("planificacion", "Planificación (administrador)", "admin", DIR_DPDH, "Planificación"),
    ("dir.dpdh", f"Director · {DIR_DPDH}", "director", DIR_DPDH, f"Director {DIR_DPDH}"),
    ("dir.dprn", f"Director · {DIR_DPRN}", "director", DIR_DPRN, f"Director {DIR_DPRN}"),
    ("dir.dop", f"Director · {DIR_DOP}", "director", DIR_DOP, f"Director {DIR_DOP}"),
    ("dir.daf", f"Director · {DIR_DAF}", "director", DIR_DAF, f"Director {DIR_DAF}"),
    ("op.defensoria", "Resp. Defensoría de la Niñez y SLIM", "tecnico", DIR_DPDH, "Resp. Defensoría de la Niñez y SLIM"),
    ("op.trabsoc", "Resp. Trabajo Social, Género y Discapacidad", "tecnico", DIR_DPDH, "Resp. Trabajo Social, Género y Discapacidad"),
    ("op.educacion", "Responsable de Educación", "tecnico", DIR_DPDH, "Responsable de Educación"),
    ("op.psico", "Técnico Psicología (GAIES)", "tecnico", DIR_DPDH, "Técnico Psicología (GAIES)"),
    ("op.salud", "Resp. Salud (por designar)", "tecnico", DIR_DPDH, "Resp. Salud (por designar)"),
    ("op.del", "Resp. DEL Medio Ambiente y Madre Tierra", "tecnico", DIR_DPRN, "Resp. DEL Medio Ambiente y Madre Tierra"),
    ("op.prod", "Téc. Coord. Programas y Proy. Productivos", "tecnico", DIR_DPRN, "Téc. Coord. Programas y Proy. Productivos"),
    ("op.obras", "Resp. Obras Públicas Urbana y Rural", "tecnico", DIR_DOP, "Resp. Obras Públicas Urbana y Rural"),
    ("op.contabilidad", "Resp. Contabilidad", "tecnico", DIR_DAF, "Resp. Contabilidad"),
]

COMUNIDADES = ["YAMPARAEZ", "MOLLE PUNKU", "BARRIO AMERICA", "CHAUNACA", "ALCANTARI", "CANDELARIA", "TOMINA PAMPA",
               "PUJYUNI", "CHULLCHUTA", "LAJASTAMBO", "SAN JUAN", "LA FLORIDA", "HUATA", "CHARCAS"]

# cod, nombre, tipo ("fun" = partidas de funcionamiento, "inv" = proyecto de inversión),
# fijos [(codigo|None, nombre, vigente, índice fin, índice físico|None, responsable, tareas|None)],
# n_extra, total nominal extras, índice base, dispersión, plantillas [(texto con {c}, responsable)]
APERTURAS = [
    dict(cod="000", nombre="Funcionamiento Ejecutivo", tipo="fun", n=0, total=0, p=0, sp=0, tpl=[],
         fijos=[("000-0000-001", "GASTOS DE FUNCIONAMIENTO EJECUTIVO MUNICIPAL", 1148430, .993, .75, "op.contabilidad", 4)]),
    dict(cod="001", nombre="Funcionamiento Concejo", tipo="fun", n=0, total=0, p=0, sp=0, tpl=[],
         fijos=[("001-0000-001", "GASTOS DE FUNCIONAMIENTO CONCEJO MUNICIPAL", 521255, .999, .75, "op.contabilidad", 4)]),
    dict(cod="097", nombre="Partidas no asignables", tipo="fun", n=0, total=0, p=0, sp=0, tpl=[],
         fijos=[("097-0000-001", "PARTIDAS NO ASIGNABLES A PROGRAMAS", 73870, 0.0, 0.0, "op.contabilidad", 4)]),
    dict(cod="099", nombre="Deuda / Crédito FNDR", tipo="fun", n=0, total=0, p=0, sp=0, tpl=[],
         fijos=[("099-0000-003", "CREDITO FNDR", 930576, 1.0, .75, "op.contabilidad", 4)]),
    dict(cod="100", nombre="Sanidad Animal", tipo="fun", n=2, total=140000, p=.97, sp=.04,
         fijos=[("100-0000-001", "PROGRAMA SANIDAD ANIMAL (FIEBRE AFTOSA)", 8227, 1.0, 1.0, "op.prod", 4)],
         tpl=[("CAMPAÑA DE VACUNACION Y DESPARASITACION - {c}", "op.prod"), ("CONTROL SANITARIO DE HATOS GANADEROS - {c}", "op.prod")]),
    dict(cod="110", nombre="Saneamiento Básico", tipo="inv", n=5, total=1350000, p=.30, sp=.12,
         fijos=[(None, "CONST. SISTEMA DE ALCANTARILLADO SANITARIO BARRIO AMERICA POBLADO DE YAMPARAEZ", 454976, .214, .206, "op.obras", 9)],
         tpl=[("CONST. SISTEMA DE AGUA POTABLE {c}", "op.obras"), ("AMPLIACION RED DE ALCANTARILLADO {c}", "op.obras"),
              ("MEJ. SISTEMA DE AGUA POTABLE COMUNIDAD {c}", "op.obras")]),
    dict(cod="120", nombre="Vialidad y Caminos", tipo="inv", n=5, total=1600000, p=.55, sp=.2,
         fijos=[], tpl=[("MEJ. CAMINO VECINAL TRAMO {c}", "op.obras"), ("CONST. PUENTE VEHICULAR {c}", "op.obras"),
                        ("EMPEDRADO DE CALLES BARRIO {c}", "op.obras")]),
    dict(cod="130", nombre="Riego y Recursos Hídricos", tipo="inv", n=5, total=900000, p=.80, sp=.15,
         fijos=[], tpl=[("CONST. SISTEMA DE MICRORIEGO {c}", "op.prod"), ("CONST. ATAJADO COMUNITARIO {c}", "op.prod"),
                        ("MEJ. CANAL DE RIEGO {c}", "op.prod")]),
    dict(cod="140", nombre="Medio Ambiente y Madre Tierra", tipo="fun", n=5, total=400000, p=.90, sp=.1,
         fijos=[], tpl=[("FORESTACION Y REFORESTACION {c}", "op.del"), ("GESTION INTEGRAL DE RESIDUOS SOLIDOS {c}", "op.del"),
                        ("PROTECCION DE CUENCAS RIO {c}", "op.del")]),
    dict(cod="210", nombre="Educación", tipo="inv", n=16, total=2660000, p=.83, sp=.14,
         fijos=[(None, "CONST. UNIDAD EDUCATIVA ZACARIAS MACY DE MOLLE PUNKU - YAMPARAEZ", 2320085, 0.0, 0.0, "op.obras", 6)],
         tpl=[("DESAYUNO ESCOLAR - UNIDAD EDUCATIVA {c}", "op.educacion"), ("MANT. Y EQUIP. UNIDAD EDUCATIVA {c}", "op.educacion"),
              ("TRANSPORTE ESCOLAR RURAL {c}", "op.educacion"), ("EQUIPAMIENTO DE LABORATORIOS UE {c}", "op.educacion")]),
    dict(cod="220", nombre="Deporte", tipo="fun", n=4, total=330000, p=1.0, sp=0.0,
         fijos=[], tpl=[("MANT. DE INFRAESTRUCTURA DEPORTIVA {c}", "op.educacion"), ("CAMPEONATOS Y JUEGOS MUNICIPALES {c}", "op.educacion")]),
    dict(cod="230", nombre="Cultura", tipo="fun", n=1, total=330000, p=.996, sp=0.0,
         fijos=[], tpl=[("FOMENTO A LA CULTURA Y TRADICIONES {c}", "op.educacion")]),
    dict(cod="240", nombre="Turismo", tipo="fun", n=3, total=380000, p=.85, sp=.1,
         fijos=[], tpl=[("PROMOCION TURISTICA RUTA DEL VINO Y {c}", "op.prod"), ("SENALIZACION TURISTICA {c}", "op.prod")]),
    dict(cod="250", nombre="Trabajo Social, Género y Discapacidad", tipo="fun", n=12, total=3200000, p=.92, sp=.1,
         fijos=[("250-0000-088", "Renta Dignidad", 729189, .689, .693, "op.trabsoc", 5)],
         tpl=[("ATENCION A PERSONAS CON DISCAPACIDAD {c}", "op.trabsoc"), ("PROGRAMA DE PREVENCION DE VIOLENCIA {c}", "op.trabsoc"),
              ("APOYO A ADULTOS MAYORES {c}", "op.trabsoc")]),
    dict(cod="260", nombre="Salud", tipo="fun", n=23, total=4400000, p=.945, sp=.07,
         fijos=[], tpl=[("SEGURO UNIVERSAL DE SALUD {c}", "op.salud"), ("COMPRA DE MEDICAMENTOS E INSUMOS {c}", "op.salud"),
                        ("MANT. DE CENTRO DE SALUD {c}", "op.salud"), ("CAMPAÑA DE PREVENCION Y VACUNACION {c}", "op.salud")]),
    dict(cod="270", nombre="Defensoría de la Niñez y SLIM", tipo="fun", n=4, total=600000, p=.92, sp=.06,
         fijos=[], tpl=[("FUNCIONAMIENTO DEFENSORIA DE LA NIÑEZ {c}", "op.defensoria"), ("SERVICIO LEGAL INTEGRAL MUNICIPAL {c}", "op.defensoria")]),
    dict(cod="280", nombre="Psicología y Prevención (GAIES)", tipo="fun", n=3, total=350000, p=.88, sp=.08,
         fijos=[], tpl=[("ATENCION PSICOLOGICA Y PREVENCION {c}", "op.psico")]),
    dict(cod="350", nombre="Desarrollo Productivo", tipo="inv", n=11, total=2000000, p=.70, sp=.18,
         fijos=[(None, "CONST. Y EQUIP. PLANTA TRANSF. DE GRANOS Y CEREALES DE ALIMENTOS BALANCEADOS MUNIC. YAMPARAEZ (YAMPARAEZ)", 4775119, .599, .611, "op.prod", 6)],
         tpl=[("FOMENTO A LA PRODUCCION AGROPECUARIA {c}", "op.prod"), ("CONST. CENTRO DE ACOPIO {c}", "op.prod"),
              ("DOTACION DE SEMILLAS Y HERRAMIENTAS {c}", "op.prod")]),
]
VIGENTE_TOTAL = 18585860


def _pesos_mensuales(rng, tipo):
    """Pesos de programación para los 12 meses: planos (funcionamiento) o curva S (inversión)."""
    if tipo == "fun":
        return [1.0] * 12
    ini = rng.randint(1, 4)
    fin = rng.randint(8, 12)
    pesos = [0.0] * 12
    n = fin - ini + 1
    for k in range(n):
        x = (k + 0.5) / n
        pesos[ini - 1 + k] = 0.35 + (1 - abs(2 * x - 1)) ** 1.2
    return pesos


def _construir_items(rng):
    """Genera los 108 ítems (proyectos y actividades) con montos escalados al vigente total."""
    items, fijos_total = [], 0
    for ap in APERTURAS:
        for (codigo, nombre, vig, p, q, resp, nt) in ap["fijos"]:
            items.append(dict(ap=ap, codigo=codigo, nombre=nombre, vigente=vig, p=p, q=q, resp=resp, tareas=nt, fijo=True))
            fijos_total += vig
        n = ap["n"]
        if n:
            pesos = [rng.uniform(0.5, 1.8) for _ in range(n)]
            for i in range(n):
                tpl, resp = ap["tpl"][i % len(ap["tpl"])]
                nombre = tpl.format(c=COMUNIDADES[(i * 3 + int(ap["cod"])) % len(COMUNIDADES)])
                p = max(0.0, min(1.0, ap["p"] + rng.uniform(-ap["sp"], ap["sp"])))
                q = max(0.0, min(1.0, p - 0.03 + rng.uniform(-0.08, 0.08))) if p < 1.0 else 1.0
                items.append(dict(ap=ap, codigo=None, nombre=nombre, vigente=ap["total"] * pesos[i] / sum(pesos),
                                  p=p, q=q, resp=resp, tareas=4 if ap["tipo"] == "fun" and ap["cod"] in ("000", "001", "097", "099") else rng.randint(4, 8), fijo=False))
    # nombres únicos
    vistos = {}
    for it in items:
        vistos[it["nombre"]] = vistos.get(it["nombre"], 0) + 1
        if vistos[it["nombre"]] > 1:
            it["nombre"] += f" - ETAPA {vistos[it['nombre']]}"
    # escalar los montos generados para que el vigente total sea Bs 18.585.860
    gen = [it for it in items if not it["fijo"]]
    nominal = sum(it["vigente"] for it in gen)
    objetivo = VIGENTE_TOTAL - fijos_total
    for it in gen:
        it["vigente"] = round(it["vigente"] * objetivo / nominal)
    resto = VIGENTE_TOTAL - sum(it["vigente"] for it in items)
    max(gen, key=lambda it: it["vigente"])["vigente"] += resto
    return items


def seed_sigem():
    print("Iniciando datos semilla SIGEM · GAM de Yamparáez · Gestión 2025...")
    Base.metadata.create_all(bind=engine)
    from app.core.database import ensure_columns
    from app.models.strategic import StrategicArea
    ensure_columns()
    db = SessionLocal()
    rng = random.Random(2025)
    try:
        tenant = db.query(Tenant).filter(Tenant.code == "MUN-YAMPARAEZ").first()
        if tenant:
            print("SIGEM ya está cargado.")
            return
        tenant = Tenant(
            code="MUN-YAMPARAEZ", name="Gobierno Autónomo Municipal de Yamparáez", department_state="Chuquisaca",
            country="Bolivia", slug="yamparaez", subscription_tier="enterprise",
            settings_json={"threshold_green": 85.0, "threshold_yellow": 70.0, "gestion": 2025},
        )
        db.add(tenant)
        db.flush()

        pw_hash = get_password_hash(SIGEM_PASSWORD)
        users = {}
        for username, full_name, role, direccion, cargo in SIGEM_USERS:
            u = User(tenant_id=tenant.id, username=username, email=f"{username}@yamparaez.gob.bo",
                     password_hash=pw_hash, full_name=full_name, role=role, direccion=direccion, cargo=cargo)
            db.add(u)
            users[username] = u
        db.flush()

        areas = {}
        for i, ap in enumerate(APERTURAS, start=1):
            a = StrategicArea(tenant_id=tenant.id, code=f"AP-{ap['cod']}", name=f"{ap['cod']} · {ap['nombre']}",
                              description="Apertura programática", weight_percentage=round(100.0 / len(APERTURAS), 2), order_index=i)
            db.add(a)
            areas[ap["cod"]] = a
        db.flush()

        items = _construir_items(rng)
        seq = {}
        for it in items:
            ap, resp = it["ap"], users[it["resp"]]
            if it["codigo"]:
                codigo = it["codigo"]
            elif ap["tipo"] == "fun":
                seq[ap["cod"]] = seq.get(ap["cod"], len(ap["fijos"])) + 1
                codigo = f"{ap['cod']}-0000-{seq[ap['cod']]:03d}"
            else:
                codigo = f"{ap['cod']}-{rng.randint(10**8, 10**9 - 1):09d}00000-000"
            it["codigo"] = codigo

            vig, tareas = int(it["vigente"]), it["tareas"]
            pesos = _pesos_mensuales(rng, ap["tipo"])
            tot = sum(pesos)
            acum_w, prev_fp, prev_fe, prev_tp, prev_te = 0.0, 0, 0, 0, 0
            p = Project(
                tenant_id=tenant.id, strategic_area_id=areas[ap["cod"]].id, responsible_id=resp.id,
                code=codigo, codigo_sigep=codigo, name=it["nombre"], description=f"Partida {codigo} - {ap['nombre']}",
                location_name="Municipio de Yamparáez", budget_allocated=vig, funding_source="SIGEP",
                start_date_planned=date(2025, 1, 1), end_date_planned=date(2025, 12, 31), status="in_execution",
                apertura_programatica=f"{ap['cod']} · {ap['nombre']}", direccion=resp.direccion,
                responsable_cargo=resp.cargo, presupuesto_vigente=vig, tareas_programadas=tareas, periodo_corte="Dic 2025",
            )
            db.add(p)
            db.flush()
            fe_total = te_total = 0
            for mes in range(12):
                acum_w += pesos[mes]
                fp_cum = vig if mes == 11 else round(vig * acum_w / tot)
                tp_cum = tareas if mes == 11 else round(tareas * acum_w / tot)
                fe_cum = round(fp_cum * it["p"])
                te_cum = int(tp_cum * it["q"] + 0.5)
                db.add(ProjectMonthlyProgress(
                    tenant_id=tenant.id, project_id=p.id, periodo=f"2025-{mes + 1:02d}",
                    fin_programado=fp_cum - prev_fp, fin_ejecutado=fe_cum - prev_fe,
                    tareas_programadas=tp_cum - prev_tp, tareas_ejecutadas=te_cum - prev_te,
                ))
                prev_fp, prev_fe, prev_tp, prev_te = fp_cum, fe_cum, tp_cum, te_cum
            p.presupuesto_ejecutado = prev_fe
            p.tareas_ejecutadas = prev_te

        db.commit()
        print(f"Municipio: {tenant.name} | {len(items)} proyectos y actividades | vigente Bs {VIGENTE_TOTAL:,}")
        print(f"Usuarios de prueba (contraseña '{SIGEM_PASSWORD}'): " + ", ".join(u[0] for u in SIGEM_USERS))
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def seed_clean():
    """Instalación limpia: un municipio vacío con un único administrador (debe cambiar su contraseña al ingresar)."""
    import secrets
    from app.core.config import settings
    Base.metadata.create_all(bind=engine)
    from app.core.database import ensure_columns
    ensure_columns()
    db = SessionLocal()
    try:
        if db.query(Tenant).first():
            print("Ya existe un municipio; no se crea nada.")
            return
        nombre = settings.MUNICIPIO_NOMBRE.strip()
        slug = "".join(c for c in nombre.lower().translate(str.maketrans("áéíóúñ", "aeioun")) if c.isalnum()) or "municipio"
        tenant = Tenant(
            code=f"MUN-{slug.upper()}", name=f"Gobierno Autónomo Municipal de {nombre}",
            department_state=settings.MUNICIPIO_DEPARTAMENTO, country="Bolivia", slug=slug,
            subscription_tier="enterprise",
            settings_json={"threshold_green": 85.0, "threshold_yellow": 70.0, "gestion": settings.GESTION},
        )
        db.add(tenant)
        db.flush()
        password = settings.ADMIN_PASSWORD or secrets.token_urlsafe(9)
        admin = User(
            tenant_id=tenant.id, username=settings.ADMIN_USERNAME, email=f"{settings.ADMIN_USERNAME}@{slug}.gob.bo",
            password_hash=get_password_hash(password), full_name="Administrador del Sistema", role="admin",
            direccion="Planificación", cargo="Administrador", must_change_password=True,
        )
        db.add(admin)
        db.commit()
        print("=" * 60)
        print(f"Municipio creado: {tenant.name} · Gestión {settings.GESTION}")
        print(f"Administrador: usuario '{settings.ADMIN_USERNAME}' · contraseña inicial '{password}'")
        print("Se pedirá cambiarla en el primer ingreso.")
        print("=" * 60)
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def seed():
    if settings_mode() == "clean":
        seed_clean()
    else:
        seed_sigem()


def settings_mode() -> str:
    from app.core.config import settings
    return (settings.SEED_MODE or "demo").strip().lower()


if __name__ == "__main__":
    seed()
