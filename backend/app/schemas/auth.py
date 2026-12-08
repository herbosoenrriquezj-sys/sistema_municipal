from pydantic import BaseModel, EmailStr
from typing import Optional

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    tenant_id: str
    user_name: str
    username: Optional[str] = None
    direccion: Optional[str] = None
    cargo: Optional[str] = None
    can_meeting_mode: bool = False
    must_change_password: bool = False

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    role: Optional[str] = None
    tenant_id: Optional[str] = None

class LoginRequest(BaseModel):
    email: Optional[str] = None  # correo o nombre de usuario
    username: Optional[str] = None
    password: str
    tenant_slug: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    tenant_id: str
    is_active: bool
    username: Optional[str] = None
    direccion: Optional[str] = None
    cargo: Optional[str] = None

    class Config:
        from_attributes = True

