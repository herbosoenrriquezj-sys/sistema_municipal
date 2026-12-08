from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.api.deps import get_db, get_current_user, require_roles, ROLES_SIGEM
from app.core.security import get_password_hash
from app.models.project import Project
from app.models.user import User

router = APIRouter(prefix="/users", tags=["Usuarios y asignación (admin)"])


class UserOut(BaseModel):
    id: str
    username: Optional[str] = None
    email: str
    full_name: str
    role: str
    direccion: Optional[str] = None
    cargo: Optional[str] = None
    is_active: bool
    n_proyectos: int = 0

    class Config:
        from_attributes = True


class UserCreate(BaseModel):
    username: str
    full_name: str
    role: str
    password: str
    direccion: Optional[str] = None
    cargo: Optional[str] = None
    email: Optional[str] = None


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    direccion: Optional[str] = None
    cargo: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None


def _out(db: Session, u: User) -> UserOut:
    n = db.query(Project).filter(Project.responsible_id == u.id).count()
    out = UserOut.model_validate(u)
    out.n_proyectos = n
    return out


def _dominio() -> str:
    from app.core.config import settings
    return f"{settings.MUNICIPIO_NOMBRE.lower().replace(' ', '')}.gob.bo".translate(str.maketrans("áéíóúñ", "aeioun"))


def _validar_password(pw: str) -> None:
    if len(pw or "") < 6:
        raise HTTPException(status_code=422, detail="La contraseña debe tener al menos 6 caracteres.")


def _validar_rol(role: str) -> None:
    if role not in ROLES_SIGEM:
        raise HTTPException(status_code=422, detail=f"Rol inválido. Use: {', '.join(ROLES_SIGEM)}.")


@router.get("", response_model=List[UserOut])
def listar_usuarios(db: Session = Depends(get_db), admin: User = Depends(require_roles(["admin"]))):
    users = db.query(User).filter(User.tenant_id == admin.tenant_id).order_by(User.full_name).all()
    return [_out(db, u) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def crear_usuario(data: UserCreate, db: Session = Depends(get_db), admin: User = Depends(require_roles(["admin"]))):
    _validar_rol(data.role)
    _validar_password(data.password)
    username = data.username.strip().lower()
    if not username:
        raise HTTPException(status_code=422, detail="El nombre de usuario es obligatorio.")
    if data.role in ("director", "tecnico") and not data.direccion:
        raise HTTPException(status_code=422, detail="Directores y operativos requieren una dirección.")
    if db.query(User).filter(User.username == username).first():
        raise HTTPException(status_code=409, detail="Ya existe un usuario con ese nombre de usuario.")
    email = (data.email or f"{username}@{_dominio()}").strip()
    if db.query(User).filter(User.tenant_id == admin.tenant_id, User.email == email).first():
        raise HTTPException(status_code=409, detail="Ya existe un usuario con ese correo.")
    user = User(
        tenant_id=admin.tenant_id, username=username, email=email,
        password_hash=get_password_hash(data.password), full_name=data.full_name.strip(),
        role=data.role, direccion=data.direccion, cargo=data.cargo, must_change_password=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _out(db, user)


@router.patch("/{user_id}", response_model=UserOut)
def actualizar_usuario(user_id: str, data: UserUpdate, db: Session = Depends(get_db),
                       admin: User = Depends(require_roles(["admin"]))):
    user = db.query(User).filter(User.id == user_id, User.tenant_id == admin.tenant_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    if user.id == admin.id and (data.is_active is False or (data.role and data.role != "admin")):
        raise HTTPException(status_code=400, detail="No puede desactivarse ni cambiar su propio rol de administrador.")
    if data.role is not None:
        _validar_rol(data.role)
        user.role = data.role
    if data.password:
        _validar_password(data.password)
        user.password_hash = get_password_hash(data.password)
        user.must_change_password = user.id != admin.id
    for campo in ("full_name", "direccion", "cargo", "is_active"):
        valor = getattr(data, campo)
        if valor is not None:
            setattr(user, campo, valor)
    # Mantener sincronizados los proyectos asignados a este responsable
    if data.cargo is not None or data.direccion is not None:
        for p in db.query(Project).filter(Project.responsible_id == user.id).all():
            p.responsable_cargo = user.cargo
            p.direccion = user.direccion
    db.commit()
    db.refresh(user)
    return _out(db, user)
