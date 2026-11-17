# Twitch Clips AI

Plataforma inteligente para detectar automáticamente los mejores momentos de una transmisión de Twitch analizando el chat y convertirlos en clips.

El plan arquitectónico y funcional completo se encuentra en [`docs/plan_maestro.md`](docs/plan_maestro.md).

---

## 🏗️ Estado de Implementación: Primera Versión Funcional (Fases 1 a 9)

| Fase | Título | Estado | Detalle |
|---|---|:---:|---|
| **Fase 1** | **Infraestructura y Monorepo** | ✅ Completada | Docker Compose (PostgreSQL 16, Redis 7, FastAPI, Celery, Next.js), uv y monorepo. |
| **Fase 2** | **Integración con Twitch OAuth 2.0 y Helix** | ✅ Completada | Token encryption (Fernet), OAuth endpoints, base de datos de canales y streams. |
| **Fase 3** | **Captura y Almacenamiento del Chat en Tiempo Real** | ✅ Completada | Twitch EventSub WebSocket, buffer por lotes y monitor en tiempo real. |
| **Fase 4** | **Procesamiento y Análisis Estadístico del Chat** | ✅ Completada | Clasificador de emociones/reacciones, agregación por ventanas de 10s y Z-Score anomaly detection. |
| **Fase 5** | **Algoritmo Viral Moment Score (VMS)** | ✅ Completada | Clustering de ventanas adyacentes, cálculo $0.3M + 0.2U + 0.2R + 0.2S + 0.1P$ (0–100) y clasificación. |
| **Fase 6** | **Sincronización Temporal y Clips** | ✅ Completada | Compensación de latencia de emisión (~4.5s), márgenes de contexto, API Helix y generación por lotes. |
| **Fase 7** | **Dashboard y KPIs Consolidados** | ✅ Completada | Resumen de métricas de la plataforma, gráficos Recharts y panel de configuración de umbrales. |
| **Fase 8** | **Validación y Banco de Pruebas (Ground-Truth)** | ✅ Completada | Harness de validación con Precision, Recall, F1-Score y rechazo de spam por métrica $U$. |
| **Fase 9** | **Despliegue y Primera Versión Funcional** | ✅ Completada | Contenedorización de producción frontend/backend, Docker Compose full-stack y migraciones Alembic. |

---

## 🏗️ Estructura del Monorepo

```text
PythonProject14/
├── frontend/               # Next.js 16 (App Router) + TypeScript + Tailwind CSS + shadcn/ui
│   ├── app/                # Rutas y páginas
│   ├── components/         # Componentes UI (KPIs, Chat, Métricas, Momentos, Clips, Benchmark, Configuración)
│   ├── hooks/              # React Query custom hooks
│   ├── services/           # Clientes HTTP (api.ts para FastAPI)
│   ├── types/              # Definiciones TypeScript compartidas
│   └── Dockerfile          # Contenedor standalone para producción
├── backend/                # FastAPI + SQLAlchemy 2 (asíncrono) + asyncpg + Celery + uv
│   ├── app/
│   │   ├── api/            # Endpoints REST (auth, channels, chat, metrics, moments, clips, dashboard, benchmark)
│   │   ├── core/           # Configuración (pydantic-settings), BD, Redis y logs estructurados
│   │   ├── models/         # Modelos SQLAlchemy (Channel, Stream, ChatMessage, Metric, Moment, Clip, Setting)
│   │   ├── workers/        # Worker Celery y tareas asíncronas
│   │   ├── collectors/     # Colectores de chat (Twitch EventSub)
│   │   ├── processors/     # Clasificación y agregación estadística
│   │   ├── detectors/      # Algoritmo de clustering y benchmark ground-truth
│   │   ├── scoring/        # Motor Viral Moment Score (VMS)
│   │   └── clips/          # Sincronización temporal con el VOD y generación de clips
│   ├── migrations/         # Migraciones asíncronas con Alembic
│   └── tests/              # 45 tests unitarios y de integración con pytest
├── infrastructure/         # Configuración de Docker y scripts auxiliares
├── docs/                   # Documentación y plan maestro
├── docker-compose.yml      # Orquestación de PostgreSQL 16, Redis 7, Backend, Worker y Frontend
├── .env.example            # Plantilla documentada de variables de entorno
└── README.md
```

---

## ⚙️ Requisitos Previos

- **Docker Desktop** (para PostgreSQL, Redis, Backend, Celery Worker y Frontend).
- **Python 3.12** y [**uv**](https://github.com/astral-sh/uv) (para desarrollo local del backend).
- **Node.js** (v20+) y **npm** (para desarrollo local del frontend).

---

## 🚀 Arranque del Proyecto

### 1. Variables de entorno

Copia la plantilla a `.env` en la raíz (y a `frontend/.env.local` si ejecutas el frontend en local):

```powershell
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env.local
```

### 2. Levantar con Docker Compose (Pila Completa)

```powershell
docker compose up -d --build
```

Esto inicia los 5 servicios interconectados:
- **`postgres`** (`localhost:5432`)
- **`redis`** (`localhost:6379`)
- **`backend`** (`http://localhost:8000`)
- **`worker`** (Celery worker conectado a Redis)
- **`frontend`** (`http://localhost:3000`)

### 3. Desarrollo Local Rápido

Si prefieres ejecutar en caliente en Windows:

**Backend:**
```powershell
cd backend
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```powershell
cd frontend
npm install
npm run dev
```

---

## 🧪 Verificación y Testing

Ejecutar la suite completa de 45 pruebas unitarias y de integración:

```powershell
cd backend
uv run pytest
uv run ruff check .
uv run mypy app
```

Validación del frontend:

```powershell
cd frontend
npm run lint
npm run build
```
