# Recortes Live (Twitch Clips AI)

Plataforma para monitorear transmisiones en vivo de Twitch, detectar picos de reacción en el chat mediante análisis estadístico y emocional, y generar clips de **30, 50 o 60 segundos** listos para ver o descargar en MP4.

El plan arquitectónico inicial se encuentra en [`docs/plan_maestro.md`](docs/plan_maestro.md).

---

## Cómo funciona (flujo completo)

1. **Conexión con Twitch (OAuth 2.0 + Helix)**
   - Vincula tu cuenta de Twitch de forma segura (tokens cifrados con Fernet en PostgreSQL).
   - Permite añadir y monitorear cualquier canal público en vivo (`rubius`, `ibai`, `auronplay`, etc.) y consultar su estado (`En vivo` / espectadores o `Inactivo`).

2. **Captura de chat en tiempo real**
   - Escucha mensajes mediante Twitch IRC y EventSub WebSocket con buffer por lotes y control de inicio/pausa desde la interfaz.
   - Guarda los mensajes y mantiene métricas de velocidad (`msg/s`) y canales activos.

3. **Análisis de frecuencia y emociones (ventanas de 10 s)**
   - Calcula estadísticas por ventanas deslizantes de 10 segundos y detecta anomalías con Z-Score robusto.
   - Clasifica reacciones en **risas**, **hype**, **sorpresa** y **peticiones de clip**, y extrae los términos más repetidos.

4. **Puntuación de momentos virales (VMS)**
   - Agrupa ventanas adyacentes en momentos candidatos y calcula el **Viral Moment Score (0–100)**:
     `VMS = 0.3M + 0.2U + 0.2R + 0.2S + 0.1P`
     - **M**: volumen y despegue de mensajes
     - **U**: participación de usuarios únicos (filtra spam de 1–2 cuentas)
     - **R**: intensidad de reacciones y emociones
     - **S**: solicitudes explícitas de clip
     - **P**: persistencia temporal del pico

5. **Creación nativa de clips de hasta 60 s**
   - Sincronización temporal con el VOD y compensación de latencia (~4.5 s).
   - Envía el parámetro oficial `duration` a la API Helix de Twitch (`POST /helix/clips?broadcaster_id=...&has_delay=false&duration={segundos}`), con soporte nativo para **30 s**, **50 s** y **60 s** (máximo oficial de Twitch).
   - Preset predeterminado de **60 s** (`25 s` antes del pico + `35 s` después).
   - Polling automático en segundo plano mientras Twitch codifica el video (10–20 s), detección de canales restringidos y regeneración inteligente cuando cambias la duración.

6. **Descarga directa en MP4**
   - El backend resuelve la URL MP4 de alta calidad mediante Twitch GQL (`GET /api/v1/clips/{clip_id}/download` y `GET /api/v1/clips/{clip_id}/download-url`).
   - Los nombres de archivo se sanitizan a ASCII seguro para la cabecera `Content-Disposition`.

---

## Interfaz web (3 columnas)

La aplicación web está organizada en dos vistas principales:

### 1. Estudio
- **Encabezado superior:** título, selector de vista (`Estudio` / `Ajustes y pruebas`) y 3 tarjetas KPI (`Momentos detectados`, `Clips generados`, `VMS medio`).
- **Columna izquierda (`Filtrar por`):** selector de duración del clip (`30 s` / `50 s` / `60 s`), rango mínimo de VMS, filtros por categoría y estado, gestor de **Canales** e indicador de **Servicios** (`API · DB · Redis`).
- **Columna central:** selector rápido entre `Momentos`, `Clips`, `Métricas` (gráfica `Recharts`) y `Chat` en vivo. Los momentos y clips se muestran en cuadrícula de 2 columnas.
- **Columna derecha (`Detalle del recorte`):** panel de inspección con onda o miniatura 16:9, reacciones del chat, cuadrícula 2×2 de metadatos y acciones directas (`Crear clip`, `Ver clip`, `Descargar`, `Re-crear`, `Comprobar`).

### 2. Ajustes y pruebas
- **Ajustes de detección:** configuración dinámica de umbral Z-Score, mensajes mínimos, usuarios distintos, ráfaga emocional, VMS mínimo, espera entre clips, duración base (15–60 s), márgenes previo/posterior y auto-generación.
- **Pruebas del detector:** benchmark ground-truth que mide **Precisión**, **Cobertura (Recall)**, **Puntaje F1**, **Rechazo de spam** y **Latencia**.

### Paleta de colores
Definida en [`frontend/app/globals.css`](frontend/app/globals.css):
- `dusty-grape` (`#f0eef6` fondo, `#e1deed` bordes, `#6a58a7` acentos y risas)
- `prussian-blue` (`#0c1327` botones principales/texto, `#3b5dc4` selección activa e hype)
- `pearl-aqua` (`#4ab1b5` estado en vivo, clips listos y servicios activos)
- `azure-mist` (`#008299` categoría sorpresa)
- `thistle` (`#96698e` peticiones, avisos y filtro de spam)

---

## Estructura del monorepo

```text
PythonProject14/
├── frontend/               # Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui
│   ├── app/                # layout.tsx, globals.css, page.tsx, providers.tsx
│   ├── components/         # studio-workspace, metrics-chart, chat-monitor, settings, benchmark
│   ├── hooks/              # Hooks de React Query (twitch, chat, metrics, moments, clips, dashboard)
│   ├── services/           # Cliente HTTP para FastAPI (api.ts)
│   ├── types/              # Tipos TypeScript compartidos
│   └── Dockerfile          # Imagen de producción
├── backend/                # FastAPI + SQLAlchemy 2 (async) + asyncpg + Celery + uv
│   ├── app/
│   │   ├── api/            # Endpoints REST (auth, channels, chat, metrics, moments, clips, dashboard, benchmark)
│   │   ├── core/           # Configuración, BD, Redis y logging estructurado
│   │   ├── models/         # Modelos SQLAlchemy
│   │   ├── schemas/        # Esquemas Pydantic
│   │   ├── collectors/     # Colectores de chat (Twitch IRC / EventSub)
│   │   ├── processors/     # Clasificador emocional y agregador por ventanas
│   │   ├── detectors/      # Detección de momentos y benchmark
│   │   ├── scoring/        # Cálculo de Viral Moment Score (VMS)
│   │   ├── clips/          # Sincronización temporal y creación de clips (Helix)
│   │   └── workers/        # Tareas Celery
│   ├── migrations/         # Migraciones Alembic
│   └── tests/              # 48 pruebas unitarias y de integración (pytest)
├── infrastructure/         # Archivos Docker y scripts de soporte
├── docs/                   # Documentación y plan maestro
├── docker-compose.yml      # Orquestación de PostgreSQL 16, Redis 7, Backend, Worker y Frontend
├── start-dev.bat           # Arranque rápido en Windows
├── stop-all.bat            # Detener servicios en Windows
├── .env.example            # Plantilla de variables de entorno
└── README.md
```

---

## Endpoints principales (API v1)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/health` | Estado de API, PostgreSQL y Redis |
| `GET` | `/api/v1/auth/twitch/login` | Inicia autenticación OAuth con Twitch |
| `GET` | `/api/v1/channels` | Lista canales monitoreados |
| `POST` | `/api/v1/channels/{channel_id}/moments/detect` | Detecta momentos virales en el historial reciente |
| `POST` | `/api/v1/moments/{moment_id}/create-clip` | Crea un clip (30, 50 o 60 s) en Twitch |
| `POST` | `/api/v1/channels/{channel_id}/auto-generate-clips` | Genera clips por lotes sobre un umbral VMS |
| `POST` | `/api/v1/clips/{clip_id}/refresh-status` | Verifica si Twitch terminó de codificar el clip |
| `GET` | `/api/v1/clips/{clip_id}/download` | Descarga directa del video en MP4 |
| `GET` | `/api/v1/clips/{clip_id}/download-url` | Obtiene la URL directa del MP4 en el CDN de Twitch |
| `GET` | `/api/v1/dashboard/summary` | Resumen global de métricas |
| `GET/PATCH` | `/api/v1/dashboard/settings` | Consulta y actualiza parámetros del motor |
| `GET/POST` | `/api/v1/benchmark/results` | Consulta o ejecuta la validación del detector |

---

## Requisitos previos

- **Docker Desktop** (PostgreSQL 16, Redis 7, backend, worker y frontend).
- **Python 3.12** y [**uv**](https://github.com/astral-sh/uv) (desarrollo local del backend).
- **Node.js 20+** y **npm** (desarrollo local del frontend).

---

## Arranque

### 1. Variables de entorno

```powershell
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env.local
```

### 2. Pila completa con Docker Compose

```powershell
docker compose up -d --build
```

Servicios expuestos:
- **Frontend:** `http://localhost:3000`
- **Backend (FastAPI):** `http://localhost:8000`
- **PostgreSQL:** `localhost:5432`
- **Redis:** `localhost:6379`

### 3. Desarrollo local (Windows)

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

*(Nota: si PostgreSQL y Redis están detenidos, la API responderá en `/health` con estado desconectado y el dashboard no podrá cargar canales, momentos ni ajustes hasta que ambos servicios estén activos.)*

---

## Verificación y pruebas

**Backend (48 pruebas):**
```powershell
backend\.venv\Scripts\pytest.exe -c backend/pyproject.toml
```

**Frontend:**
```powershell
npm --prefix frontend run lint
npm --prefix frontend run build
```
