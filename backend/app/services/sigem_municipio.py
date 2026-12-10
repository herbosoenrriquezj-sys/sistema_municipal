"""Ajustes propios de cada municipio (se guardan en la base de datos, en tenants.settings_json)."""
from app.core.config import settings
from app.models.tenant import Tenant

CAMPOS = ("direccion", "telefono", "correo", "firma_elaborado", "firma_aprobado")


def leer(t: Tenant | None) -> dict:
    guardado = (t.settings_json or {}) if t else {}
    nombre = guardado.get("nombre") or settings.MUNICIPIO_NOMBRE
    return {
        "nombre": nombre,
        "institucion": t.name if t else f"Gobierno Autónomo Municipal de {nombre}",
        **{c: guardado.get(c, "") for c in CAMPOS},
        "avisos": bool(guardado.get("avisos", True)),
    }


def guardar(t: Tenant, datos: dict) -> None:
    t.name = datos["institucion"]
    nuevo = dict(t.settings_json or {})  # diccionario nuevo para que SQLAlchemy detecte el cambio
    nuevo.update({c: datos[c] for c in ("nombre", *CAMPOS, "avisos")})
    t.settings_json = nuevo
