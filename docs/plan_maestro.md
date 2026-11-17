Perfecto. Vamos a plantearlo como un proyecto de software real, con una arquitectura que permita comenzar con la **opción A (detección mediante el chat de Twitch)** y evolucionar posteriormente hacia la **opción B (análisis multimodal mediante IA)** sin tener que reconstruir todo el sistema.

Mi recomendación es desarrollar una plataforma web SaaS, donde los usuarios puedan conectar sus canales de Twitch, analizar transmisiones y obtener automáticamente clips de los momentos más interesantes.

# PLAN MAESTRO DEL PROYECTO
## Sistema inteligente de detección y generación automática de clips de Twitch

### 1. Objetivo general

Desarrollar una plataforma que analice las interacciones de los espectadores en el chat de Twitch para identificar automáticamente los momentos más relevantes de una transmisión y convertirlos en clips de vídeo.

El sistema utilizará algoritmos de análisis de actividad, comportamiento colectivo y procesamiento de lenguaje natural para determinar qué momentos tienen mayor potencial de convertirse en contenido destacado.

El proyecto tendrá dos grandes etapas evolutivas:

| Etapa | Sistema | Objetivo |
|---|---|---|
| Primera versión | Opción A | Detectar momentos mediante el análisis del chat. |
| Segunda versión | Opción B | Incorporar análisis de audio, voz, vídeo e inteligencia artificial. |

**Resultado final:** una herramienta capaz de identificar, clasificar, recortar y preparar automáticamente los mejores momentos de una transmisión.

---

# 2. Alcance funcional del producto

La plataforma tendrá los siguientes módulos:

| Módulo | Responsabilidad |
|---|---|
| Autenticación | Registro, inicio de sesión y conexión con Twitch. |
| Gestión de canales | Administrar los canales conectados. |
| Captura de chat | Recibir y almacenar mensajes en tiempo real. |
| Motor de análisis | Procesar las interacciones del chat. |
| Detección de momentos | Identificar picos de actividad. |
| Sistema de puntuación | Calcular el potencial de cada momento. |
| Generador de clips | Crear clips utilizando los timestamps detectados. |
| Gestión de vídeos | Visualizar, organizar y descargar clips. |
| Dashboard | Mostrar estadísticas y resultados. |
| Configuración | Personalizar parámetros de detección. |

Estos módulos deben diseñarse independientemente para facilitar la incorporación de nuevas funcionalidades.

---

# 3. Arquitectura tecnológica

Propongo utilizar las siguientes tecnologías:

| Componente | Tecnología | Función |
|---|---|---|
| Frontend | Next.js + TypeScript | Interfaz de usuario. |
| Diseño | Tailwind CSS + shadcn/ui | Componentes visuales. |
| Backend | Python + FastAPI | API principal. |
| Base de datos | PostgreSQL | Usuarios, canales, transmisiones y clips. |
| Tiempo real | Twitch EventSub | Captura de mensajes. |
| Procesamiento asíncrono | Celery | Ejecutar tareas en segundo plano. |
| Cola de tareas | Redis | Gestionar procesamiento. |
| Procesamiento multimedia | FFmpeg | Recortar y transformar vídeos. |
| Autenticación | OAuth 2.0 | Conexión segura con Twitch. |
| Almacenamiento | S3 compatible | Guardar vídeos y resultados. |
| Contenedores | Docker | Entorno de desarrollo y despliegue. |

### Arquitectura general

```text
                  USUARIO
                     |
                     v
              NEXT.JS FRONTEND
                     |
                     v
              FASTAPI BACKEND
                     |
          +----------+----------+
          |          |          |
          v          v          v
       Twitch     PostgreSQL   Redis
       OAuth      Database     Queue
          |
          v
     TWITCH EVENTSUB
          |
          v
    CHAT COLLECTOR
          |
          v
    CHAT PROCESSOR
          |
          v
    MOMENT DETECTOR
          |
          v
    VIRAL SCORE ENGINE
          |
          v
    CLIP GENERATOR
          |
          v
         FFMPEG
          |
          v
      CLIP STORAGE
          |
          v
      DASHBOARD
```

---

# 4. PLAN DE DESARROLLO: OPCIÓN A

Esta será nuestra primera versión funcional.

## FASE 0. Análisis y definición del proyecto

**Objetivo:** establecer las reglas de funcionamiento, los requerimientos y la estructura general del sistema.

### Actividades

1. Definir el funcionamiento general de la plataforma.
2. Establecer los requisitos funcionales.
3. Establecer los requisitos no funcionales.
4. Definir los tipos de usuarios.
5. Diseñar los módulos principales.
6. Definir el flujo de información.
7. Diseñar la arquitectura del backend.
8. Diseñar la arquitectura del frontend.
9. Definir las tecnologías definitivas.
10. Establecer los criterios de aceptación de cada módulo.

**Entregables:**
- Documento de requisitos.
- Diagrama de arquitectura.
- Diagrama de flujo.
- Especificación de módulos.
- Plan de desarrollo.

---

## FASE 1. Configuración del entorno y estructura del proyecto

**Objetivo:** preparar el entorno de desarrollo y crear la estructura inicial del sistema.

### Actividades

1. Crear el repositorio Git.
2. Configurar el entorno de desarrollo.
3. Configurar Docker.
4. Crear el proyecto Next.js.
5. Crear el proyecto FastAPI.
6. Configurar PostgreSQL.
7. Configurar Redis.
8. Configurar Celery.
9. Configurar variables de entorno.
10. Configurar comunicación entre frontend y backend.
11. Implementar un sistema básico de logs.
12. Configurar migraciones de base de datos.

### Estructura propuesta

```text
twitch-clips-ai/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── services/
│   ├── types/
│   └── public/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── collectors/
│   │   ├── processors/
│   │   ├── detectors/
│   │   ├── scoring/
│   │   ├── clips/
│   │   └── workers/
│   │
│   ├── migrations/
│   └── tests/
│
├── infrastructure/
│   ├── docker/
│   └── scripts/
│
├── docs/
│
├── docker-compose.yml
├── .env.example
└── README.md
```

**Criterio de finalización:** todos los servicios deben ejecutarse correctamente y comunicarse entre sí.

---

## FASE 2. Integración con Twitch

**Objetivo:** permitir que los usuarios conecten sus cuentas de Twitch y seleccionar los canales que desean analizar.

### Actividades

1. Crear una aplicación en Twitch Developer Console.
2. Configurar Client ID y Client Secret.
3. Configurar las URL de redireccionamiento OAuth.
4. Implementar autenticación OAuth 2.0.
5. Obtener el identificador del usuario.
6. Obtener información del canal.
7. Implementar almacenamiento seguro de tokens.
8. Implementar renovación de tokens cuando corresponda.
9. Implementar desconexión de cuentas.
10. Consultar el estado de las transmisiones.
11. Implementar el registro de canales conectados.
12. Gestionar permisos y scopes de Twitch.

### Integración principal

Utilizaremos:

- Twitch OAuth.
- Twitch Helix API.
- Twitch EventSub.

Documentación oficial:

- [OAuth de Twitch](https://dev.twitch.tv/docs/authentication/?utm_source=chatgpt.com)
- [EventSub](https://dev.twitch.tv/docs/eventsub/?utm_source=chatgpt.com)
- [Twitch API](https://dev.twitch.tv/docs/api/?utm_source=chatgpt.com)

**Criterio de finalización:**

Un usuario puede conectar su cuenta de Twitch, visualizar su canal y autorizar a nuestra aplicación para recibir los mensajes del chat.

---

## FASE 3. Captura y almacenamiento del chat

**Objetivo:** desarrollar el sistema encargado de recibir y almacenar los mensajes enviados durante una transmisión.

Esta fase es fundamental porque los datos recopilados serán la base de nuestro algoritmo de detección.

### Actividades

1. Implementar la conexión EventSub.
2. Configurar la suscripción `channel.chat.message`.
3. Recibir mensajes en tiempo real.
4. Obtener el contenido de cada mensaje.
5. Registrar el identificador del espectador.
6. Registrar la fecha y hora de recepción.
7. Identificar emotes.
8. Identificar mensajes repetidos.
9. Procesar notificaciones especiales.
10. Validar los mensajes recibidos.
11. Almacenar los mensajes en PostgreSQL.
12. Implementar mecanismos de reconexión.
13. Gestionar interrupciones de conexión.
14. Registrar estadísticas de recepción.

### Ejemplo de información almacenada

```json
{
  "channel": "streamer123",
  "username": "viewer45",
  "message": "JAJAJAJA NO PUEDE SER",
  "timestamp": "2026-11-16T22:30:15Z",
  "message_type": "text",
  "emotes": [],
  "source": "twitch_eventsub"
}
```

### Diseño de la base de datos

Tablas iniciales:

| Tabla | Información |
|---|---|
| users | Usuarios de nuestra plataforma. |
| twitch_accounts | Cuentas conectadas. |
| channels | Canales que se analizarán. |
| streams | Transmisiones registradas. |
| chat_messages | Mensajes recibidos. |
| chat_events | Eventos especiales. |

**Criterio de finalización:**

El sistema puede recibir y almacenar continuamente los mensajes de una transmisión sin perder la sincronización temporal.

---

## FASE 4. Procesamiento y análisis del chat

**Objetivo:** transformar los mensajes almacenados en información estadística que permita identificar momentos interesantes.

Aquí comienza el desarrollo de nuestro primer componente inteligente.

### Actividades

**4.1. Análisis de frecuencia**

1. Calcular mensajes por segundo.
2. Calcular mensajes por cada 5 segundos.
3. Calcular mensajes por cada 10 segundos.
4. Calcular mensajes por cada 30 segundos.
5. Calcular promedios de actividad.
6. Identificar incrementos repentinos.

**4.2. Análisis de participación**

1. Contabilizar espectadores activos.
2. Identificar usuarios que participan repetidamente.
3. Calcular espectadores únicos por intervalo.
4. Medir la concentración de mensajes.
5. Identificar cambios en la participación colectiva.

**4.3. Análisis de reacciones**

1. Detectar mensajes de risa.
2. Detectar expresiones de sorpresa.
3. Identificar expresiones de emoción.
4. Identificar mensajes de celebración.
5. Analizar repetición de emotes.
6. Detectar reacciones colectivas.

**4.4. Procesamiento estadístico**

1. Crear ventanas temporales.
2. Calcular medias móviles.
3. Calcular desviaciones estándar.
4. Detectar anomalías.
5. Comparar actividad actual con actividad histórica.
6. Normalizar los indicadores.

### Ejemplo

Imaginemos que tenemos los siguientes resultados:

| Intervalo | Mensajes | Usuarios activos |
|---|---:|---:|
| 00:10:00 | 12 | 8 |
| 00:10:10 | 15 | 10 |
| 00:10:20 | 18 | 13 |
| 00:10:30 | 95 | 58 |
| 00:10:40 | 120 | 75 |
| 00:10:50 | 25 | 19 |

El sistema detecta que entre 00:10:30 y 00:10:40 existe un incremento considerable de actividad.

Este intervalo se convierte en un candidato a momento destacado.

**Criterio de finalización:** el sistema puede identificar automáticamente los intervalos con mayor actividad y generar estadísticas del comportamiento del chat.

---

## FASE 5. Desarrollo del algoritmo de detección de momentos

**Objetivo:** construir el algoritmo que determine cuáles son los mejores momentos de una transmisión.

Este será uno de los componentes más importantes del proyecto.

### Actividades

1. Definir los indicadores de detección.
2. Establecer ventanas de análisis.
3. Calcular la actividad promedio.
4. Detectar picos estadísticos.
5. Detectar reacciones colectivas.
6. Detectar incrementos de espectadores activos.
7. Identificar intervalos consecutivos.
8. Unificar eventos cercanos.
9. Eliminar eventos poco relevantes.
10. Establecer una duración preliminar de los momentos.
11. Calcular la relevancia de cada momento.
12. Ordenar los resultados.

### Nuestro algoritmo: Viral Moment Score

Propondría crear un sistema propio denominado **Viral Moment Score (VMS)**.

Su función será asignar una puntuación de 0 a 100 a cada momento.

Podemos comenzar con esta distribución:

| Indicador | Peso |
|---|---:|
| Incremento de mensajes | 30 % |
| Usuarios activos | 20 % |
| Reacciones y emotes | 20 % |
| Análisis de palabras y expresiones | 20 % |
| Persistencia de la reacción | 10 % |
| **Total** | **100 %** |

La fórmula inicial:

\[
VMS = 0.30M + 0.20U + 0.20R + 0.20S + 0.10P
\]

Donde:

- M: intensidad de mensajes.
- U: participación de usuarios.
- R: intensidad de reacciones.
- S: relevancia semántica.
- P: persistencia de la reacción.

Cada indicador debe normalizarse previamente entre 0 y 100.

### Clasificación de momentos

| Puntuación | Clasificación |
|---|---|
| 90-100 | Extraordinario |
| 80-89 | Excelente |
| 70-79 | Muy interesante |
| 60-69 | Interesante |
| Menos de 60 | Baja prioridad |

Estos umbrales son iniciales. Se ajustarán mediante pruebas con transmisiones reales.

### Ejemplo de resultados

| Momento | VMS | Clasificación |
|---|---:|---|
| 00:15:32 | 96 | Extraordinario |
| 00:48:19 | 89 | Excelente |
| 01:23:45 | 84 | Excelente |
| 02:10:12 | 65 | Interesante |

**Criterio de finalización:** el algoritmo identifica, puntúa y ordena los momentos interesantes sin intervención manual.

---

## FASE 6. Sincronización temporal y generación de clips

**Objetivo:** convertir los momentos detectados en fragmentos reales de vídeo.

Esta fase requiere especial atención.

El chat y el vídeo deben compartir una referencia temporal. No podemos asumir que la hora de recepción de un mensaje representa exactamente el segundo en que ocurrió el evento en el vídeo.

### Actividades

1. Registrar el inicio de cada transmisión.
2. Obtener información de los VOD.
3. Asociar los timestamps del chat con la línea temporal del vídeo.
4. Considerar el retraso de transmisión.
5. Calcular el timestamp inicial del clip.
6. Calcular el timestamp final.
7. Definir duraciones configurables.
8. Validar que el fragmento exista.
9. Evitar clips duplicados.
10. Crear el clip.
11. Consultar el estado de procesamiento.
12. Guardar los resultados.

### Ejemplo

El algoritmo detecta un momento en el segundo 3600 de la transmisión.

Podríamos configurar:

- 20 segundos anteriores.
- 40 segundos posteriores.

Resultado:

```text
Momento detectado: 01:00:00

Inicio del clip: 00:59:40
Final del clip: 01:00:40

Duración: 60 segundos
```

### ¿Cómo obtendremos los vídeos?

Hay dos alternativas:

**Alternativa 1: Twitch API**

Utilizar la API oficial para crear clips desde VOD.

Twitch dispone de un endpoint específico:

`POST /helix/videos/clips`

Permite crear clips a partir de una posición determinada del VOD, con duraciones de entre 5 y 60 segundos.

**Alternativa 2: Procesamiento mediante FFmpeg**

Cuando tengamos acceso legítimo al archivo de vídeo, podremos procesarlo directamente utilizando FFmpeg.

Esto permitirá tener mayor control sobre:
- Recortes.
- Resolución.
- Relación de aspecto.
- Codificación.
- Subtítulos.

Documentación: [Twitch Clips API](https://dev.twitch.tv/docs/api/reference/clips?utm_source=chatgpt.com).

**Importante:** para la primera versión recomiendo utilizar la API de Twitch para generar clips. Así evitamos complicarnos inicialmente con la obtención y gestión de archivos de vídeo.

Debemos tener en cuenta que el endpoint de clips en directo no permite seleccionar arbitrariamente un momento pasado; para nuestros momentos detectados previamente es preferible trabajar con VOD y su correspondiente offset.

**Criterio de finalización:** el sistema puede convertir un momento detectado en un clip real y asociarlo con su registro en la plataforma.

---

## FASE 7. Dashboard y visualización de resultados

**Objetivo:** desarrollar la interfaz desde la cual los usuarios podrán controlar y visualizar el funcionamiento del sistema.

### Secciones del dashboard

**7.1. Resumen general**

Mostrar:

- Canales conectados.
- Transmisiones analizadas.
- Mensajes procesados.
- Momentos detectados.
- Clips generados.

**7.2. Monitor de transmisión**

Mostrar:

- Estado del directo.
- Actividad del chat.
- Mensajes por segundo.
- Usuarios activos.
- Gráfica de actividad temporal.

**7.3. Momentos destacados**

Mostrar:

- Timestamp.
- Puntuación VMS.
- Nivel de relevancia.
- Número de mensajes.
- Número de usuarios activos.

**7.4. Biblioteca de clips**

Mostrar:

- Miniatura.
- Nombre del canal.
- Fecha de creación.
- Duración.
- Puntuación.
- Estado del procesamiento.
- Botón de reproducción.
- Botón de descarga.

**7.5. Configuración**

Permitir:

- Ajustar la sensibilidad de detección.
- Establecer duración de clips.
- Configurar puntuación mínima.
- Activar o desactivar detección automática.
- Establecer límites de generación.

**Criterio de finalización:** un usuario puede administrar sus canales, consultar estadísticas y reproducir los clips generados.

---

## FASE 8. Pruebas, validación y optimización

**Objetivo:** comprobar que el sistema identifica momentos realmente interesantes y no simplemente cualquier incremento de mensajes.

### Actividades

1. Seleccionar transmisiones de prueba.
2. Recopilar mensajes de diferentes canales.
3. Analizar transmisiones con alta actividad.
4. Analizar transmisiones con baja actividad.
5. Comparar resultados con clips creados manualmente.
6. Identificar falsos positivos.
7. Identificar momentos interesantes no detectados.
8. Ajustar los pesos del VMS.
9. Optimizar el procesamiento.
10. Evaluar el rendimiento.
11. Realizar pruebas de carga.
12. Corregir errores.

### Métricas de evaluación

| Métrica | Qué evalúa |
|---|---|
| Precision | Cuántos momentos detectados realmente son interesantes. |
| Recall | Cuántos momentos interesantes consigue encontrar. |
| F1-score | Equilibrio entre Precision y Recall. |
| Latencia | Tiempo entre la detección y el resultado. |
| Tasa de duplicados | Momentos repetidos innecesariamente. |

Una parte importante será construir un pequeño conjunto de referencia: transmisiones donde una persona haya identificado manualmente los momentos destacados. Esto nos permitirá evaluar objetivamente el algoritmo.

---

## FASE 9. Despliegue y primera versión funcional

**Objetivo:** publicar el sistema para que pueda utilizarse fuera del entorno de desarrollo.

### Actividades

1. Preparar los contenedores Docker.
2. Configurar el servidor.
3. Desplegar el frontend.
4. Desplegar el backend.
5. Configurar PostgreSQL.
6. Configurar Redis.
7. Configurar almacenamiento de vídeos.
8. Configurar HTTPS.
9. Configurar dominio.
10. Configurar logs.
11. Implementar monitoreo.
12. Realizar pruebas de funcionamiento en producción.

### Resultado de la primera versión

Al finalizar esta fase tendremos:

**Un sistema funcional que:**

- Permite conectar cuentas de Twitch.
- Recibe mensajes del chat.
- Analiza el comportamiento de los espectadores.
- Detecta picos de actividad.
- Calcula una puntuación de relevancia.
- Identifica los mejores momentos.
- Genera clips automáticamente desde VOD.
- Presenta los resultados en un dashboard.

---

# 5. SEGUNDA ETAPA: OPCIÓN B — INTELIGENCIA ARTIFICIAL MULTIMODAL

Una vez que la opción A esté funcionando correctamente, comenzaremos a desarrollar la segunda versión.

Aquí el objetivo será que el sistema no dependa exclusivamente del chat.

Incorporaremos información del audio y del vídeo para mejorar la precisión de detección.

### FASE 10. Análisis de audio

**Objetivo:** detectar eventos interesantes mediante el audio del streamer.

Actividades:

1. Obtener el audio de la transmisión.
2. Extraer segmentos de audio.
3. Implementar reconocimiento de voz.
4. Detectar cambios en el volumen.
5. Identificar gritos y expresiones de sorpresa.
6. Detectar risas.
7. Analizar cambios en la intensidad vocal.
8. Identificar eventos sonoros.
9. Generar timestamps de eventos.
10. Integrar resultados con el motor VMS.

Tecnologías posibles:

- Whisper.
- librosa.
- PyTorch.
- Modelos de clasificación de audio.

### FASE 11. Análisis semántico avanzado

**Objetivo:** comprender mejor el contexto de las conversaciones.

Actividades:

1. Implementar modelos de procesamiento de lenguaje natural.
2. Clasificar emociones.
3. Identificar expresiones de sorpresa.
4. Detectar humor.
5. Analizar conversaciones colectivas.
6. Identificar frases relevantes.
7. Relacionar las reacciones con el audio.
8. Generar descripciones de momentos.

### FASE 12. Análisis visual del vídeo

**Objetivo:** identificar eventos interesantes directamente en el contenido visual.

Actividades:

1. Extraer fotogramas del vídeo.
2. Detectar cambios de escena.
3. Analizar movimientos relevantes.
4. Identificar elementos visuales.
5. Detectar eventos del videojuego cuando el modelo y el juego lo permitan.
6. Analizar cambios visuales.
7. Generar indicadores de relevancia.
8. Sincronizar los resultados con chat y audio.

Tecnologías posibles:

- OpenCV.
- PyTorch.
- YOLO.
- Modelos de visión artificial.

### FASE 13. Fusión multimodal

Esta será la fase más importante de la segunda etapa.

Vamos a combinar las tres fuentes de información:

| Fuente | Información |
|---|---|
| Chat | Reacciones de los espectadores. |
| Audio | Emociones, voz y sonidos. |
| Vídeo | Eventos y cambios visuales. |

El sistema calculará una puntuación combinada.

Por ejemplo:

\[
VMS_{multimodal} =
0.35C + 0.30A + 0.35V
\]

Donde:

- C: relevancia del chat.
- A: relevancia del audio.
- V: relevancia visual.

Los pesos deberán calibrarse experimentalmente.

**Resultado:** un sistema capaz de identificar momentos destacados incluso cuando no existe un pico importante de mensajes.

### FASE 14. Edición automática avanzada

Actividades:

1. Generar subtítulos automáticos.
2. Identificar al hablante.
3. Adaptar vídeos a formato vertical.
4. Detectar la región visual más importante.
5. Crear diseños para TikTok.
6. Crear diseños para YouTube Shorts.
7. Crear diseños para Instagram Reels.
8. Generar títulos.
9. Generar descripciones.
10. Exportar clips en diferentes resoluciones.

---

# 6. Modelo de datos definitivo

Propongo comenzar con las siguientes entidades:

| Entidad | Descripción |
|---|---|
| User | Usuarios de la plataforma. |
| TwitchAccount | Cuentas de Twitch conectadas. |
| Channel | Canales registrados. |
| Stream | Transmisiones analizadas. |
| ChatMessage | Mensajes recopilados. |
| ChatMetric | Estadísticas de actividad. |
| DetectedMoment | Momentos detectados. |
| MomentScore | Puntuaciones de relevancia. |
| Clip | Clips generados. |
| ClipMetadata | Información complementaria del clip. |
| ProcessingTask | Tareas de procesamiento. |
| UserSettings | Configuraciones personales. |

La estructura debe permitir añadir posteriormente entidades como:

- AudioEvent.
- Transcription.
- VisualEvent.
- EmotionDetection.
- MultimodalScore.

De esta manera, la segunda etapa se integra sobre la primera.

---

# 7. Cronograma estimado

Considerando un desarrollo individual y trabajando de manera progresiva:

| Fase | Actividad | Tiempo estimado |
|---|---|---:|
| 0 | Análisis y planificación | 3 días |
| 1 | Configuración del entorno | 4 días |
| 2 | Integración con Twitch | 5 días |
| 3 | Captura y almacenamiento del chat | 6 días |
| 4 | Procesamiento y análisis | 7 días |
| 5 | Algoritmo VMS | 7 días |
| 6 | Generación de clips | 7 días |
| 7 | Dashboard | 8 días |
| 8 | Pruebas y optimización | 6 días |
| 9 | Despliegue | 4 días |

**Primera versión: aproximadamente 8-10 semanas**, dependiendo de la experiencia, las pruebas y los inconvenientes de integración.

La segunda etapa (opción B) requerirá una planificación adicional.

---

# 8. Criterios de éxito del proyecto

No consideraremos terminada la primera versión simplemente porque genere clips.

Necesitamos validar que realmente identifica momentos interesantes.

Propongo estos objetivos iniciales:

| Indicador | Objetivo inicial |
|---|---:|
| Captura de mensajes | Continua durante el directo |
| Detección automática | Sin intervención manual |
| Generación de clips | Automática |
| Duración de clips | Configurable |
| Puntuación de relevancia | 0-100 |
| Identificación de duplicados | Implementada |
| Dashboard | Funcional |
| Evaluación de detección | Mediante Precision, Recall y F1 |

Los resultados de precisión se establecerán después de las primeras pruebas con transmisiones reales.

---

# 9. Orden de ejecución recomendado

Para evitar desarrollar funcionalidades que todavía no necesitamos, seguiremos este orden:

| Prioridad | Módulo | Dependencia |
|---|---|---|
| 1 | Estructura del proyecto | Ninguna |
| 2 | Autenticación Twitch | Proyecto inicial |
| 3 | Captura del chat | Autenticación |
| 4 | Almacenamiento | Captura |
| 5 | Análisis estadístico | Almacenamiento |
| 6 | Detección de momentos | Análisis |
| 7 | Viral Moment Score | Detección |
| 8 | Sincronización con VOD | Twitch API |
| 9 | Generación de clips | Sincronización |
| 10 | Dashboard | API y procesamiento |
| 11 | Pruebas | Sistema integrado |
| 12 | Despliegue | Sistema validado |
| 13 | Análisis de audio | Primera versión |
| 14 | Análisis visual | Primera versión |
| 15 | Fusión multimodal | Audio + vídeo + chat |

---

# 10. Documentación oficial y recursos técnicos

Estas serán nuestras principales referencias durante el desarrollo:

**Integración con Twitch**
- [Twitch Developer Documentation](https://dev.twitch.tv/docs/?utm_source=chatgpt.com)
- [EventSub Chat Messages](https://dev.twitch.tv/docs/eventsub/reference/chat?utm_source=chatgpt.com)
- [Twitch Authentication](https://dev.twitch.tv/docs/chat/authenticating?utm_source=chatgpt.com)

**Backend y procesamiento**
- [FastAPI](https://fastapi.tiangolo.com/?utm_source=chatgpt.com)
- [Celery](https://docs.celeryq.dev/?utm_source=chatgpt.com)
- [Redis](https://redis.io/docs/latest/?utm_source=chatgpt.com)

**Procesamiento multimedia**
- [FFmpeg](https://ffmpeg.org/documentation.html?utm_source=chatgpt.com)
- [OpenCV](https://docs.opencv.org/?utm_source=chatgpt.com)
- [Whisper](https://github.com/openai/whisper?utm_source=chatgpt.com)

---

# 11. Resultado final que queremos construir

Visualiza el producto terminado:

Un usuario entra a nuestra plataforma y conecta su cuenta de Twitch.

Selecciona una transmisión y activa el análisis automático.

Mientras transmite, nuestro sistema:

1. Recibe los mensajes del chat.
2. Analiza las reacciones de los espectadores.
3. Detecta los momentos más interesantes.
4. Calcula su puntuación VMS.
5. Identifica los timestamps.
6. Genera los clips.
7. Los organiza en una biblioteca.
8. Permite descargarlos y compartirlos.

Posteriormente, con la opción B, el sistema también analizará el audio y el vídeo para mejorar la detección.

**La visión del producto es construir un asistente inteligente de creación de contenido para streamers.**

---

## 12. Primera tarea que debemos ejecutar

Mi recomendación es que no comencemos programando directamente el algoritmo.

Primero debemos construir la infraestructura y comprobar que podemos capturar correctamente los mensajes de Twitch.

El primer hito será:

**HITO 1 — Captura de chat en tiempo real**

- Crear la aplicación de Twitch.
- Configurar OAuth.
- Conectar un canal.
- Implementar EventSub.
- Recibir mensajes.
- Almacenarlos en PostgreSQL.
- Visualizarlos en tiempo real desde una interfaz básica.

Cuando esto funcione, tendremos la materia prima para desarrollar nuestro algoritmo.

**Una decisión arquitectónica importante:** desde el inicio separaremos el recolector de chat, el motor de análisis y el generador de clips. Así, cuando incorporemos audio y vídeo, no tendremos que modificar todo el sistema.
