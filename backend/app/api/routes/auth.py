from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.api.deps import get_db, get_current_user, ROLES_REUNION
from pydantic import BaseModel
from app.core.config import settings
from app.core.security import verify_password, create_access_token, get_password_hash
from app.models.user import User
from app.services import sigem_municipio
from app.services.sigem_bitacora import registrar
from app.schemas.auth import Token, UserResponse, LoginRequest

router = APIRouter(prefix="/auth", tags=["Autenticación"])

GRUPOS = {
    "admin": "Autoridades", "alcalde": "Autoridades", "secretario": "Autoridades",
    "director": "Directores", "tecnico": "Operativos",
}
ORDEN_ROL = {"alcalde": 0, "secretario": 1, "admin": 2, "director": 3, "tecnico": 4}


def _find_user(db: Session, ident: str) -> User | None:
    ident = (ident or "").strip()
    if not ident:
        return None
    return db.query(User).filter(
        User.is_active == True,  # noqa: E712
        or_(User.username == ident, User.email == ident),
    ).first()


def _token_for(user: User) -> dict:
    token = create_access_token(subject=user.id, role=user.role, tenant_id=user.tenant_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role,
        "tenant_id": user.tenant_id,
        "user_name": user.full_name,
        "username": user.username,
        "direccion": user.direccion,
        "cargo": user.cargo,
        "can_meeting_mode": user.role in ROLES_REUNION,
        "must_change_password": bool(user.must_change_password),
    }


@router.post("/login", response_model=Token)
def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """Inicio de sesión compatible con Swagger UI (username = usuario o correo)."""
    user = _find_user(db, form_data.username)
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return _token_for(user)


@router.post("/login-json", response_model=Token)
def login_json(request: LoginRequest, db: Session = Depends(get_db)):
    """Inicio de sesión JSON para el frontend (usuario o correo + contraseña personal)."""
    user = _find_user(db, request.username or request.email or "")
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario o contraseña incorrectos")
    return _token_for(user)


class CambioPassword(BaseModel):
    current_password: str
    new_password: str


@router.get("/config")
def config_publica(db: Session = Depends(get_db)):
    """Identidad pública del municipio para login, barra superior y título."""
    from app.models.tenant import Tenant
    t = db.query(Tenant).order_by(Tenant.created_at).first()
    datos = sigem_municipio.leer(t)
    return {
        "municipio": datos["nombre"],
        "titulo": f"GAM de {datos['nombre']}",
        "nombre_completo": datos["institucion"],
        "gestion": settings.GESTION,
    }


@router.post("/change-password")
def cambiar_password(data: CambioPassword, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="La contraseña actual no es correcta.")
    if len(data.new_password) < 8:
        raise HTTPException(status_code=422, detail="La nueva contraseña debe tener al menos 8 caracteres.")
    if data.new_password == data.current_password:
        raise HTTPException(status_code=422, detail="La nueva contraseña debe ser distinta de la actual.")
    user.password_hash = get_password_hash(data.new_password)
    user.must_change_password = False
    registrar(db, user, "Cambió su contraseña")
    db.commit()
    return {"ok": True}


@router.get("/login-users")
def login_users(db: Session = Depends(get_db)):
    """Lista pública (solo nombres de usuario y cargo) para el selector de ingreso del prototipo."""
    users = db.query(User).filter(User.is_active == True, User.username != None).all()  # noqa: E711,E712
    users.sort(key=lambda u: (ORDEN_ROL.get(u.role, 9), u.full_name))
    return [
        {"username": u.username, "label": u.full_name, "role": u.role, "grupo": GRUPOS.get(u.role, "Otros")}
        for u in users
    ]


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return current_user
