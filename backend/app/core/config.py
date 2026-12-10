import json
from typing import List, Union
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", ".env.local", "../.env.local"),  # .env.local lo genera `neon deploy` (DATABASE_URL de Neon)
        env_ignore_empty=True,
        extra="ignore",
    )

    PROJECT_NAME: str = "Sistema de Gerencia de Proyectos Municipal (SGP)"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "clave_secreta_super_segura_para_desarrollo_cambiar_en_produccion"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    DATABASE_URL: str = "sqlite:///./sgp_municipal.db"
    AUTO_SEED: bool = True
    FRONTEND_DIST_DIR: str = ""
    CORS_ALLOW_ALL: bool = True

    # --- Identidad del municipio (una instancia por municipio) ---
    MUNICIPIO_NOMBRE: str = "Yamparáez"      # ej. "Yotala"
    MUNICIPIO_DEPARTAMENTO: str = "Chuquisaca"
    GESTION: int = 2025
    SEED_MODE: str = "demo"                  # demo = datos de ejemplo de Yamparáez | clean = solo administrador
    ADMIN_USERNAME: str = "planificacion"
    ADMIN_PASSWORD: str = ""                 # vacío = se genera una y se imprime en el log

    # --- Avisos por correo (opcional). Sin SMTP_HOST no se envía nada ---
    SMTP_HOST: str = ""                      # ej. smtp.gmail.com
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""                  # en Gmail: "contraseña de aplicación"
    SMTP_FROM: str = ""                      # vacío = SMTP_USER
    APP_URL: str = ""                        # dirección del sistema, para incluirla en los correos

    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, str) and v.startswith("["):
            return json.loads(v)
        return v


settings = Settings()
