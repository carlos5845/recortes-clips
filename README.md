# Twitch Clips AI

Plataforma inteligente para detectar automáticamente los mejores momentos de una transmisión de Twitch analizando el chat y convertirlos en clips.

El plan arquitectónico y funcional completo se encuentra en [`docs/plan_maestro.md`](docs/plan_maestro.md).

---

## 🏗️ Estructura del Monorepo

```text
PythonProject14/
├── frontend/               # Next.js 16 (App Router) + TypeScript + Tailwind CSS + shadcn/ui
│   ├── app/                # Rutas y páginas (incluye layout con React Query y monitor)
│   ├── components/         # Componentes UI (shadcn) y tarjetas de estado
│   ├── hooks/              # Custom hooks (useHealth con React Query)
│   ├── services/           # Clientes HTTP (api.ts para FastAPI)
│   └── types/              # Definiciones TypeScript compartidas
├── backend/                # FastAPI + SQLAlchemy 2 (asíncrono) + asyncpg + Celery + uv
│   ├── app/
│   │   ├── api/            # Endpoints REST (/health, y futuros /auth, /channels, etc.)
│   │   ├── core/           # Configuración (pydantic-settings), BD, Redis y logs estructurados
│   │   ├── models/         # Modelos SQLAlchemy (DeclarativeBase)
│   │   ├── workers/        # Worker Celery y tareas asíncronas en segundo plano
│   │   ├── collectors/     # Colectores de chat (Twitch EventSub para Fase 3)
│   │   ├── processors/     # Procesamiento y métricas temporales de chat (Fase 4)
│   │   ├── detectors/      # Algoritmo de detección de picos y momentos (Fase 5)
│   │   ├── scoring/        # Motor Viral Moment Score (VMS) (Fase 5)
│   │   └── clips/          # Generación y sincronización de clips (Fase 6)
│   ├── migrations/         # Migraciones asíncronas con Alembic
│   └── tests/              # Tests unitarios y de integración con pytest
├── infrastructure/         # Configuración de Docker y scripts auxiliares
├── docs/                   # Documentación y plan maestro
├── docker-compose.yml      # Orquestación de PostgreSQL 16, Redis 7, Backend y Worker
├── .env.example            # Plantilla documentada de variables de entorno
└── README.md
```

---

## ⚙️ Requisitos Previos

- **Docker Desktop** (para PostgreSQL, Redis, Backend y Celery Worker).
- **Python 3.12** y [**uv**](https://github.com/astral-sh/uv) (para desarrollo local del backend).
- **Node.js** (v20+) y **npm** (para desarrollo local del frontend).

---

## 🚀 Arranque del Proyecto

### 1. Variables de entorno

Copia la plantilla a `.env` en la raíz (y si trabajas en local con el frontend, a `frontend/.env.local`):

```powershell
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env.local
```

### 2. Levantar la infraestructura y servicios backend (Docker Compose)

```powershell
docker compose up -d --build
```

Esto inicia 4 servicios comunicados entre sí:
- **`postgres`** (`localhost:5432`)
- **`redis`** (`localhost:6379`)
- **`backend`** (`http://localhost:8000`)
- **`worker`** (Celery worker conectado a Redis)

Verifica que estén todos saludables (`healthy`):
```powershell
docker compose ps
```

Verifica el endpoint de salud:
```powershell
curl http://localhost:8000/health
# {"status":"ok","db":"ok","redis":"ok"}
```

### 3. Levantar el Frontend (Next.js)

En una terminal independiente:

```powershell
cd frontend
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador para ver el monitor del sistema en tiempo real.

---

## 🧪 Pruebas y Validación de Calidad

### Backend

```powershell
cd backend
uv run pytest
uv run ruff check .
uv run mypy app
```

### Frontend

```powershell
cd frontend
npm run lint
npm run build
```

---

## 🗺️ Estado del Proyecto y Hoja de Ruta

- [x] **Fase 1: Preparación del entorno y arquitectura base** (COMPLETADO)
  - Monorepo estructurado
  - Docker Compose (PostgreSQL 16, Redis 7, FastAPI, Celery)
  - Backend FastAPI asíncrono, Alembic y Celery verificados
  - Frontend Next.js con React Query, shadcn/ui y monitor de `/health`
- [ ] **Fase 2: Integración con Twitch (Hito 1 - Parte 1)**
  - Twitch Developer Console (Client ID & Secret)
  - Flujo OAuth 2.0 y almacenamiento cifrado de tokens
  - Helix API: listar canales y estado de streams
- [ ] **Fase 3: Captura y almacenamiento del chat (Hito 1 - Parte 2)**
  - Twitch EventSub WebSocket (`channel.chat.message`)
  - Pipeline de ingesta asíncrona hacia PostgreSQL
- [ ] **Fase 4 & 5: Motor de análisis y Viral Moment Score (VMS)**
- [ ] **Fase 6: Sincronización VOD y generación de clips**
- [ ] **Fase 7: Dashboard completo de analítica y clips**
