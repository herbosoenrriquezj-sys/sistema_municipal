from app.models.sigem_bitacora import SigemBitacora
from app.models.user import User


def registrar(db, user: User, accion: str, detalle: str = "") -> None:
    """Anota un cambio. Se llama antes del commit, así el cambio y su anotación se guardan juntos."""
    db.add(SigemBitacora(
        tenant_id=user.tenant_id, usuario_id=user.id, usuario=user.full_name, rol=user.role,
        accion=accion, detalle=detalle[:1000],
    ))
