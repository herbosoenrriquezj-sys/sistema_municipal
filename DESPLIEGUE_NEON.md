# Despliegue por municipio: Render (gratis) + Neon (PostgreSQL gratis)

Una instancia y una base de datos por municipio. Repetir los pasos para cada uno (Yotala, Yamparáez).

## 1. Crear la base de datos en Neon
1. Cree una cuenta en https://neon.tech (puede entrar con GitHub o Google).
2. **New Project** → nombre `sigem-yotala` → región más cercana (São Paulo si aparece).
3. En el panel, botón **Connect** → copie la cadena que empieza con `postgresql://...` (con `?sslmode=require`).
4. Repita con otro proyecto `sigem-yamparaez`.

## 2. Crear el servicio en Render
1. https://dashboard.render.com → **New → Blueprint** → elija el repositorio `sistema_municipal`.
   (render.yaml ya define `sigem-yotala` y `sigem-yamparaez`.)
2. Render pedirá dos valores por servicio:
   - `DATABASE_URL`: la cadena de Neon de ese municipio.
   - `ADMIN_PASSWORD`: contraseña inicial del administrador (ej. `Inicial2026`). Se obliga a cambiarla al primer ingreso.
3. Espere el despliegue (5-10 min la primera vez). En el registro verá "Municipio creado: ...".

## 3. Primer ingreso
- Abra la dirección `https://sigem-yotala.onrender.com` (la de su servicio).
- Usuario `planificacion` + la contraseña inicial → cree su contraseña personal.
- Asignación → Usuarios y roles: cree alcalde, secretario, directores y técnicos.
- Asignación → Importar desde Excel: descargue la plantilla, llénela y súbala.

## Notas
- Plan gratis de Render: el servidor se duerme tras 15 min sin uso (la primera carga tarda ~1 min). Para uso diario pase ese servicio a Starter (~7 US$/mes). Los datos no se pierden porque están en Neon.
- Las variables `MUNICIPIO_NOMBRE`, `GESTION`, `SEED_MODE=clean` ya están en render.yaml.
- Copia de seguridad: Neon guarda historial de cambios; para una copia propia use `pg_dump` con la cadena de conexión.
