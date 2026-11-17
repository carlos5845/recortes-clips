---
sessionId: session-261116-224657-wy0k
---

# Requisitos

### Resumen y objetivos
Respuesta directa: **la preparación del proyecto (Fase 1 del plan maestro) necesita 4 etapas**. Después de eso empieza la codificación funcional, que comienza con el **Hito 1: captura de chat en tiempo real**.

La propuesta es ir en este orden: **primero la infraestructura y las librerías, luego la codificación**. Así lo recomienda la sección 12 del plan maestro. Cuando termine la preparación, el esqueleto del proyecto debe:
- arrancar con un solo comando: `docker compose up`;
- tener todos los servicios comunicándose entre sí.

Este es el criterio de finalización de la Fase 1.

### Alcance
#### Incluido (preparación)
- Estructura del monorepo en la raíz actual `D:\proyecto\PythonProject14`: `frontend/`, `backend/`, `infrastructure/`, `docs/`.
- Git, `.gitignore`, `.env.example`, `README.md`.
- Backend Python 3.12 + FastAPI, con las librerías gestionadas con **uv**.
- PostgreSQL, Redis y un worker de Celery en **Docker Compose**.
- Migraciones con Alembic y un sistema básico de logs.
- Frontend con Next.js + TypeScript + Tailwind CSS + shadcn/ui.
- Comunicación entre frontend y backend: CORS, cliente API y endpoint `/health`.

#### Fuera de alcance (corresponde a la fase de codificación posterior)
- OAuth de Twitch, EventSub, modelos de dominio, el algoritmo VMS, la generación de clips y el dashboard (Fases 2 a 7).
- El despliegue a producción (Fase 9) y las librerías de IA multimodal de la Opción B (Whisper, OpenCV, YOLO). Se instalarán cuando se necesiten, para no inflar el entorno.

### Requisitos funcionales y criterios de aceptación
- `docker compose up` levanta `postgres`, `redis`, `backend` y `worker` sin errores.
- `GET http://localhost:8000/health` devuelve el estado de la base de datos y de Redis (`ok`).
- Una tarea Celery de prueba (`ping`) se ejecuta en el worker y devuelve su resultado.
- `alembic upgrade head` se ejecuta sin errores contra PostgreSQL.
- `npm run dev` en `frontend/` abre una página que muestra el estado del backend consultando `/health`.
- Los secretos (`TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, URLs de la base de datos y de Redis) solo se leen de `.env`, y `.env.example` documenta todas las variables.

### Hoja de ruta posterior (codificación, solo como referencia)
| Bloque | Fases del plan maestro |
|---|---|
| Hito 1: captura de chat | Fases 2 y 3 |
| Motor de análisis y VMS | Fases 4 y 5 |
| Clips y sincronización con el VOD | Fase 6 |
| Dashboard | Fase 7 |
| Validación y despliegue | Fases 8 y 9 |

# Diseño técnico

### Estado actual
- La raíz contiene solo `main.py` (plantilla de PyCharm), `pyproject.toml` (sin dependencias, `requires-python >=3.12`) y `plan_maestro.md`.
- Herramientas detectadas en el equipo: Node v26, npm 12, Docker 29.9, uv 0.11.7 y Git 2.55.

### Decisiones clave
- **Monorepo en la raíz actual**:
  - se elimina `main.py`;
  - el `pyproject.toml` pasa a `backend/pyproject.toml` (proyecto `twitch-clips-backend`);
  - `plan_maestro.md` se mueve a `docs/`.
- **uv** como gestor del backend, con `uv.lock` versionado.
- **Docker Compose** para PostgreSQL 16, Redis 7, el backend y el worker de Celery.
  - El worker corre en Linux (contenedor), lo que evita las limitaciones de Celery en Windows.
  - Para desarrollo rápido, el backend también puede ejecutarse en local con `uv run uvicorn`.
- **SQLAlchemy 2 asíncrono + asyncpg + Alembic**, porque la ingesta de chat será intensiva en I/O.
- **pydantic-settings** para la configuración centralizada en `app/core/config.py`.
- El frontend se ejecuta en local con `npm run dev` y no dentro de Docker, para tener recarga en caliente rápida en Windows.

### Librerías
**Backend (runtime):** `fastapi`, `uvicorn[standard]`, `pydantic-settings`, `sqlalchemy[asyncio]`, `asyncpg`, `alembic`, `psycopg[binary]` (para Alembic síncrono), `celery`, `redis`, `httpx`, `websockets` (EventSub), `cryptography` (cifrado de tokens), `structlog`.

**Backend (desarrollo):** `pytest`, `pytest-asyncio`, `ruff`, `mypy`.

**Frontend:** `next`, `react`, `typescript`, `tailwindcss`, shadcn/ui (`button`, `card`, `badge`), `@tanstack/react-query`, `recharts` (para las gráficas de la Fase 7).

### Estructura de archivos
```text
PythonProject14/
├── frontend/            # create-next-app (app router, TS, Tailwind)
│   ├── app/  components/  hooks/  services/api.ts  types/  public/
├── backend/
│   ├── pyproject.toml  uv.lock  Dockerfile  alembic.ini
│   ├── app/
│   │   ├── main.py            # FastAPI + CORS + router /health
│   │   ├── api/health.py
│   │   ├── core/config.py  core/logging.py  core/db.py  core/redis.py
│   │   ├── models/base.py     # DeclarativeBase
│   │   ├── schemas/ services/ collectors/ processors/
│   │   ├── detectors/ scoring/ clips/
│   │   └── workers/celery_app.py  workers/tasks.py (ping)
│   ├── migrations/            # Alembic env.py asíncrono
│   └── tests/test_health.py
├── infrastructure/docker/  infrastructure/scripts/
├── docs/plan_maestro.md
├── docker-compose.yml  .env.example  .gitignore  README.md
```

### Diagrama de arquitectura
```mermaid
graph LR
  FE[Next.js local :3000] -->|HTTP /health| BE[FastAPI :8000]
  BE --> PG[(PostgreSQL)]
  BE --> RD[(Redis)]
  BE -->|enqueue| RD
  RD --> WK[Celery worker]
  WK --> PG
```

### Riesgos
- **Node v26 es muy reciente** y puede dar incompatibilidades con Next.js. Mitigación: fijar `engines` y, si falla, usar Node LTS.
- **Rutas de Windows y finales de línea** en los Dockerfile y scripts. Mitigación: `.gitattributes` con `eol=lf` para `*.sh`.
- **Conflictos de puertos** (5432, 6379). Mitigación: puertos configurables en `.env`.

# Pruebas

### Enfoque de validación
Cada etapa termina con una verificación ejecutable por el agente.

### Escenarios clave
- `uv sync` en `backend/` instala las dependencias sin errores, y `uv run ruff check .` pasa.
- `uv run pytest` ejecuta `tests/test_health.py` (con `httpx.AsyncClient`) y pasa.
- `docker compose up -d --build`: los 4 servicios quedan en estado `running/healthy`.
- `curl http://localhost:8000/health` devuelve `{"status":"ok","db":"ok","redis":"ok"}`.
- `docker compose exec backend uv run alembic upgrade head` se ejecuta sin errores.
- Enviar la tarea `ping` desde el backend: el worker la ejecuta y devuelve `pong`.
- En `frontend/`, `npm run build` y `npm run lint` pasan, y la página principal muestra el estado del backend.

### Casos límite
- Con Redis detenido, `/health` informa `redis: error` en lugar de lanzar una excepción.
- Si falta una variable obligatoria en `.env`, el backend falla al arrancar con un mensaje claro de pydantic-settings.

# Delivery Steps

### ✓ Step 1: Estructura del monorepo y configuración base
El repositorio tiene la estructura del plan maestro, Git inicializado y las variables de entorno documentadas.

- `git init` y `.gitignore` (Python, Node, `.env`, `.venv`, `node_modules`) y `.gitattributes`.
- Crear `frontend/`, `backend/app/...` (todos los subpaquetes con `__init__.py`), `infrastructure/docker`, `infrastructure/scripts` y `docs/`.
- Mover `plan_maestro.md` a `docs/` y eliminar el `main.py` de plantilla.
- Mover y adaptar `pyproject.toml` a `backend/pyproject.toml`.
- Crear `.env.example` con las variables de Postgres, Redis, Twitch, CORS y logs.
- Crear `README.md` con las instrucciones de arranque.

### ✓ Step 2: Backend FastAPI con librerías instaladas mediante uv
El backend arranca en local, con configuración, logs y un `/health` probado con pytest.

- `uv add` de las dependencias runtime y `uv add --dev` de las de desarrollo listadas en el diseño.
- `core/config.py` (pydantic-settings), `core/logging.py` (structlog), `core/db.py` (engine asíncrono) y `core/redis.py`.
- `app/main.py` con CORS hacia `localhost:3000` y el router `api/health.py`, que comprueba la base de datos y Redis.
- `tests/test_health.py` y la configuración de ruff y pytest en `pyproject.toml`.
- Verificar con `uv run pytest` y `uv run ruff check`.

### ✓ Step 3: Infraestructura Docker: PostgreSQL, Redis, Celery y Alembic
`docker compose up` levanta los 4 servicios, las migraciones funcionan y el worker ejecuta tareas.

- `backend/Dockerfile` basado en uv (python:3.12-slim).
- `docker-compose.yml` con `postgres:16`, `redis:7`, `backend` y `worker`, healthchecks y volúmenes.
- `workers/celery_app.py` (broker y backend en Redis) y `workers/tasks.py` con la tarea `ping`.
- `alembic init` con `env.py` asíncrono, `models/base.py` y una migración inicial vacía.
- Verificar: contenedores en estado healthy, `/health` en ok, `alembic upgrade head` y `ping`, que devuelve `pong`.

### ✓ Step 4: Frontend Next.js conectado al backend
El frontend se ejecuta en local y muestra en vivo el estado del backend.

- `npx create-next-app` en `frontend/` (TypeScript, Tailwind, App Router, ESLint).
- `npx shadcn init` y los componentes `button`, `card` y `badge`.
- Instalar `@tanstack/react-query` y `recharts`, y crear las carpetas `hooks/`, `services/` y `types/`.
- `services/api.ts` usando `NEXT_PUBLIC_API_URL`, y la página inicial con una tarjeta de estado que consume `/health`.
- Verificar con `npm run lint`, `npm run build` y el arranque junto al backend.
- Actualizar el README con el flujo completo de desarrollo como punto de partida del Hito 1.