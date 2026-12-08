from typing import Generator, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
import jwt
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login", auto_error=False)

# Jerarquía SIGEM
ROLES_SIGEM = ["admin", "alcalde", "secretario", "director", "tecnico"]
ROLES_GLOBALES = ["admin", "alcalde", "secretario"]  # ven todo el municipio
ROLES_REUNION = ["alcalde", "secretario", "director"]  # pueden usar Modo reunión


def get_db() -> Generator:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No autenticado. Por favor inicie sesión.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_error
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
    except jwt.PyJWTError:
        raise credentials_error
    if not user_id:
        raise credentials_error
    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()  # noqa: E712
    if not user:
        raise credentials_error
    return user


def require_roles(allowed_roles: list[str]):
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles and current_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permisos insuficientes. Su rol '{current_user.role}' no tiene acceso a esta función.",
            )
        return current_user
    return role_checker


def scope_projects(query, user: User):
    """Restringe una consulta de Project según la jerarquía del usuario."""
    from app.models.project import Project
    query = query.filter(Project.tenant_id == user.tenant_id)
    if user.role == "tecnico":
        return query.filter(Project.responsible_id == user.id)
    if user.role == "director":
        return query.filter(Project.direccion == user.direccion)
    if user.role in ROLES_GLOBALES or user.role == "super_admin":
        return query
    # Roles legados u otros: sin acceso a datos SIGEM
    return query.filter(Project.id == "")
