"""Avisos por correo.

La cuenta que envía se configura con variables de entorno (SMTP_*), nunca en la base de datos.
Solo se escribe a quienes el administrador les puso un correo de avisos. Si el envío falla,
se anota en el registro del servidor y el sistema sigue funcionando.
"""
import logging
import smtplib
import ssl
import threading
from email.message import EmailMessage

from app.core.config import settings
from app.models.tenant import Tenant
from app.models.user import User
from app.services import sigem_municipio

log = logging.getLogger("sigem.avisos")


def configurado() -> bool:
    return bool(settings.SMTP_HOST and (settings.SMTP_FROM or settings.SMTP_USER))


def enviar_correo(destino: str, asunto: str, texto: str) -> None:
    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM or settings.SMTP_USER
    msg["To"] = destino
    msg["Subject"] = " ".join(asunto.split())[:200]
    pie = "\n\n—\nAviso automático de SIGEM."
    if settings.APP_URL:
        pie += f" Ingrese en {settings.APP_URL}"
    msg.set_content(texto + pie)

    contexto = ssl.create_default_context()
    if settings.SMTP_PORT == 465:
        servidor = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20, context=contexto)
    else:
        servidor = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20)
    with servidor as s:
        if settings.SMTP_PORT != 465:
            s.starttls(context=contexto)
        if settings.SMTP_USER:
            s.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        s.send_message(msg)


def _enviar_todos(destinos: list, asunto: str, texto: str) -> None:
    for d in destinos:
        try:
            enviar_correo(d, asunto, texto)
        except Exception as e:  # un correo que falla no debe afectar a los demás
            log.warning("No se pudo enviar un aviso: %s", type(e).__name__)


def avisar(db, tenant_id: str, usuarios: list, asunto: str, texto: str) -> None:
    """Se llama después del commit. El envío corre aparte para no hacer esperar a quien está trabajando."""
    if not configurado() or not sigem_municipio.leer(db.get(Tenant, tenant_id))["avisos"]:
        return
    destinos = sorted({u.correo_avisos for u in usuarios if u and u.is_active and u.correo_avisos})
    if destinos:
        threading.Thread(target=_enviar_todos, args=(destinos, asunto, texto), daemon=True).start()


def administradores(db, tenant_id: str) -> list:
    return db.query(User).filter(User.tenant_id == tenant_id, User.role == "admin").all()


def aprobadores(db, proyecto) -> list:
    """El director de la dirección del proyecto; si no tiene correo, los administradores."""
    directores = db.query(User).filter(
        User.tenant_id == proyecto.tenant_id, User.role == "director", User.direccion == proyecto.direccion
    ).all()
    con_correo = [u for u in directores if u.is_active and u.correo_avisos]
    return con_correo or administradores(db, proyecto.tenant_id)
