# MediCore

Sistema integral de gestión hospitalaria desarrollado como **avance funcional de los Sprints 1 a 3**. Permite iniciar sesión por roles, administrar pacientes y episodios de atención, y operar una cola de urgencias priorizada con asignación de médicos y cierre de atenciones.

> Proyecto académico. Todos los pacientes, usuarios y registros clínicos son ficticios y tienen fines demostrativos.

---

## Contenido

- [Stack tecnológico](#stack-tecnológico)
- [Funcionalidades implementadas](#funcionalidades-implementadas)
- [Roles y permisos](#roles-y-permisos)
- [Cuentas de demostración](#cuentas-de-demostración)
- [Inicio rápido con Docker](#inicio-rápido-con-docker)
- [Inicio local](#inicio-local)
- [Compilación de producción](#compilación-de-producción)
- [Arquitectura del proyecto](#arquitectura-del-proyecto)
- [Modelo de datos](#modelo-de-datos)
- [API REST](#api-rest)
- [Reglas de negocio](#reglas-de-negocio)
- [Variables de entorno](#variables-de-entorno)
- [Scripts disponibles](#scripts-disponibles)
- [Guion de demostración](#guion-de-demostración)
- [Alcance y decisiones](#alcance-y-decisiones)
- [Preparado para los siguientes sprints](#preparado-para-los-siguientes-sprints)
- [Solución de problemas](#solución-de-problemas)

---

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19 + TypeScript + Vite + React Router |
| Estilos | CSS propio, diseño responsive, sin frameworks de UI |
| Backend | Node.js 20+ + Express (JavaScript ES Modules) |
| Base de datos | PostgreSQL 14+ (probado con PostgreSQL 16) |
| Autenticación | JWT + bcryptjs |
| Contenedores | Docker + Docker Compose |
| Control de versiones | Git / GitHub |

No se usan librerías de componentes, estado global externo ni ORM. El objetivo es mantener una primera entrega funcional, legible y fácil de ejecutar.

---

## Funcionalidades implementadas

### Sprint 1 — Autenticación, roles y dashboard

- Login con usuario y contraseña.
- Sesión persistida con JWT en `localStorage` y validación mediante `GET /api/auth/me`.
- Rutas protegidas y redirección al login cuando el token no es válido.
- Cuatro roles: Administrador, Admisiones, Médico y Urgencias.
- Sidebar con navegación, identidad del usuario y cierre de sesión.
- Dashboard con indicadores: pacientes, episodios abiertos, emergencias en espera, atenciones activas y médicos disponibles.
- Cola de prioridad resumida, equipo médico y pacientes recientes.
- Layout responsive con menú lateral móvil.
- Estados de carga, vacío, error y confirmaciones mediante toasts.

### Sprint 2 — Pacientes, admisiones y episodios

- Listado de pacientes con búsqueda por nombre, documento o historia clínica.
- Registro de pacientes con validaciones de campos obligatorios, correo y fecha de nacimiento.
- Edición de datos del paciente.
- Generación automática de historia clínica (`MC-000001`, `MC-000002`, …).
- Cálculo automático de edad a partir de la fecha de nacimiento.
- Detalle del paciente con datos de contacto, información clínica, alergias y registro.
- Historial de episodios por paciente.
- Creación de episodios de tipo consulta, urgencia u hospitalización.
- Envío de un episodio de urgencia abierto a la cola de emergencias.
- Cierre automático del episodio al finalizar la atención de urgencias.

### Sprint 3 — Urgencias priorizadas y recursos

- Registro de emergencias con prioridad **Alta**, **Media** o **Baja**.
- Asociación automática a un episodio de urgencia si no se selecciona uno existente.
- Tablero con columnas: **En espera**, **En atención** y **Finalizadas**.
- Cola ordenada por prioridad (`Alta → Media → Baja`) y, dentro de cada nivel, por hora de ingreso.
- Reclasificación de prioridad desde el tablero.
- Filtro por prioridad.
- Asignación de un médico disponible e inicio de atención.
- Exclusividad de recurso: un médico solo puede atender una emergencia activa a la vez.
- Asignación protegida por transacción PostgreSQL, bloqueo `FOR UPDATE` e índice único parcial.
- Cambio de estado: `En espera → En atención → Finalizada`.
- Al finalizar: se registra la hora de cierre, se libera el médico y se cierra el episodio asociado.
- Actualización automática del tablero cada 25 segundos y botón de actualización manual.
- Indicadores de espera, médicos disponibles y alerta cuando no hay recursos libres.
- Permisos diferenciados para triaje, asignación y finalización.

### Fuera de alcance

No se implementan los Sprints 4–6 (hospitalización completa, farmacia, facturación, auditoría avanzada, etc.). Solo se dejaron los puntos de extensión descritos al final de este documento.

---

## Roles y permisos

| Acción | Administrador | Admisiones | Médico | Urgencias |
| --- | :---: | :---: | :---: | :---: |
| Ver dashboard | ✅ | ✅ | ✅ | ✅ |
| Consultar pacientes e historial | ✅ | ✅ | ✅ | ✅ |
| Registrar / editar pacientes | ✅ | ✅ | — | — |
| Crear episodios | ✅ | ✅ | — | ✅ |
| Registrar emergencias | ✅ | ✅ | — | ✅ |
| Reclasificar prioridad (triaje) | ✅ | — | ✅ | ✅ |
| Asignar médico | ✅ | — | ✅ | ✅ |
| Finalizar atención | ✅ | — | ✅ | ✅ |

La API vuelve a validar los permisos en el servidor; no depende únicamente de que la interfaz oculte botones.

---

## Cuentas de demostración

| Rol | Usuario | Contraseña | Nombre |
| --- | --- | --- | --- |
| Administrador | `admin` | `admin123` | Ana Torres |
| Admisiones | `admisiones` | `admisiones123` | Luis Ramírez |
| Médico | `medico` | `medico123` | Dr. Diego García |
| Urgencias | `urgencias` | `urgencias123` | Carla Méndez |

Médicos adicionales para probar la asignación de recursos:

| Usuario | Contraseña | Nombre |
| --- | --- | --- |
| `dr.vargas` | `medico123` | Dra. Sofía Vargas |
| `dr.rojas` | `medico123` | Dr. Martín Rojas |

Los datos iniciales incluyen 4 pacientes, 4 episodios y 4 emergencias: una prioridad alta en espera, una media en espera, una baja en atención y una finalizada. Quedan dos médicos disponibles.

---

## Inicio rápido con Docker

Requisito: Docker Desktop o Docker Engine con Compose.

```bash
docker compose up --build
```

Abrir: **http://localhost:4000**

El contenedor de la aplicación espera a que PostgreSQL esté saludable, crea el esquema y carga los datos ficticios automáticamente en el primer arranque.

Para reiniciar la base de datos desde cero:

```bash
docker compose down -v
docker compose up --build
```

> Si el puerto `5432` ya está ocupado por un PostgreSQL local, detén ese servicio o cambia el mapeo de puertos en `docker-compose.yml`.

---

## Inicio local

### Requisitos

- Node.js 20 o superior.
- npm 10 o superior.
- PostgreSQL 14 o superior en ejecución.

### 1. Configurar variables de entorno

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

En macOS/Linux:

```bash
cp .env.example .env
```

Edita `.env` si tus credenciales de PostgreSQL son distintas:

```env
DATABASE_URL=postgresql://medicore:medicore@localhost:5432/medicore
```

### 2. Instalar dependencias

```bash
npm install
```

El `postinstall` de la raíz instala automáticamente las dependencias de `client/` y `server/`.

### 3. Preparar la base de datos

```bash
npm run db:setup
```

Este comando:

1. Crea la base de datos si no existe (el usuario de PostgreSQL debe tener permiso `CREATEDB`).
2. Aplica el esquema de `server/src/db/schema.sql`.
3. Carga usuarios, pacientes, episodios y emergencias ficticias si las tablas están vacías.

Si prefieres crear la base de datos manualmente:

```sql
CREATE DATABASE medicore;
```

### 4. Iniciar el entorno de desarrollo

```bash
npm run dev
```

| Servicio | URL |
| --- | --- |
| Frontend (Vite) | http://localhost:5173 |
| API REST | http://localhost:4000 |
| Health check | http://localhost:4000/api/health |

Vite redirige las peticiones `/api` al backend en el puerto 4000.

### 5. Restaurar datos de demostración

```bash
npm run db:reset
```

Elimina el esquema `public` y lo recrea con los datos ficticios iniciales.

---

## Compilación de producción

```bash
npm run build
npm start
```

El backend sirve el frontend compilado desde `client/dist` y expone la API en el mismo puerto. Abrir **http://localhost:4000**.

Antes de publicar, configura como mínimo:

```env
NODE_ENV=production
JWT_SECRET=una-clave-larga-y-segura
CORS_ORIGIN=http://localhost:4000
DATABASE_URL=postgresql://usuario:clave@host:5432/medicore
```

---

## Arquitectura del proyecto

```text
.
├─ client/                      # Aplicación React + TypeScript
│  ├─ src/
│  │  ├─ components/            # Layout, formularios, modales, badges, estados
│  │  ├─ context/               # Autenticación y toasts
│  │  ├─ lib/                   # Cliente API, formato, permisos
│  │  ├─ pages/                 # Login, dashboard, pacientes, urgencias
│  │  ├─ types.ts               # Tipos compartidos del dominio
│  │  ├─ App.tsx                # Rutas
│  │  └─ styles.css             # Sistema visual y responsive
│  └─ vite.config.ts
│
├─ server/                      # API REST Express
│  ├─ src/
│  │  ├─ config/                # Variables de entorno
│  │  ├─ db/                    # Pool, esquema, seed, setup y reset
│  │  ├─ middleware/            # Autenticación, roles y errores
│  │  ├─ modules/
│  │  │  ├─ auth/               # Login y sesión
│  │  │  ├─ patients/           # Pacientes y episodios
│  │  │  ├─ emergencies/        # Cola, triaje, asignación y estados
│  │  │  ├─ doctors/            # Disponibilidad médica
│  │  │  └─ dashboard/          # Resumen del panel
│  │  └─ utils/                 # Validación, errores y formateo
│  └─ package.json
│
├─ scripts/setup.cjs            # Instalación de client y server
├─ Dockerfile                   # Build multi-stage
├─ docker-compose.yml           # PostgreSQL + aplicación
├─ .env.example
└─ package.json                 # Scripts de orquestación
```

### Flujo de una emergencia

```text
Paciente
  └─ Episodio de urgencia (abierto)
       └─ Emergencia (prioridad Alta/Media/Baja)
            ├─ En espera
            ├─ Asignación de médico → En atención
            └─ Finalización → Emergencia finalizada + episodio cerrado + médico libre
```

---

## Modelo de datos

| Tabla | Propósito |
| --- | --- |
| `users` | Usuarios, rol, especialidad y estado activo. |
| `patients` | Datos demográficos, documento, historia clínica y alergias. |
| `episodes` | Episodios de atención (consulta, urgencia, hospitalización). |
| `emergencies` | Cola de urgencias, prioridad, estado, médico y marcas de tiempo. |

Relaciones principales:

- Un paciente tiene muchos episodios.
- Un episodio pertenece a un paciente.
- Una emergencia pertenece a un paciente y a un episodio.
- Un episodio solo puede tener una emergencia registrada.
- Un médico puede tener como máximo una emergencia en estado `en_atencion` (capacidad configurable, actualmente 1).

Restricciones destacadas:

- `patients.document_number` es único.
- `patients.medical_record_number` se genera con secuencia (`MC-000001`).
- `episodes.episode_number` se genera con secuencia (`EP-000001`).
- `emergencies.episode_id` es único.
- Índice parcial `one_active_case_per_doctor` para garantizar la exclusividad del médico.

---

## API REST

Todas las rutas, excepto el login y el health check, requieren:

```http
Authorization: Bearer <token>
```

### Autenticación

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Inicia sesión y devuelve token + usuario. |
| `GET` | `/api/auth/me` | Devuelve el usuario autenticado. |

### Pacientes y episodios

| Método | Ruta | Roles | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/patients?search=` | Todos | Lista o busca pacientes. |
| `POST` | `/api/patients` | Admin, Admisiones | Registra un paciente. |
| `GET` | `/api/patients/:id` | Todos | Detalle con historial de episodios. |
| `PUT` | `/api/patients/:id` | Admin, Admisiones | Actualiza un paciente. |
| `POST` | `/api/patients/:id/episodes` | Admin, Admisiones, Urgencias | Crea un episodio. |

### Emergencias

| Método | Ruta | Roles | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/emergencies?status=&priority=` | Todos | Lista la cola ordenada por prioridad y llegada. |
| `POST` | `/api/emergencies` | Admin, Admisiones, Urgencias | Registra una emergencia. |
| `PATCH` | `/api/emergencies/:id/priority` | Admin, Médico, Urgencias | Reclasifica la prioridad. |
| `PATCH` | `/api/emergencies/:id/assign` | Admin, Médico, Urgencias | Asigna un médico e inicia atención. |
| `PATCH` | `/api/emergencies/:id/status` | Admin, Médico, Urgencias | Cambia el estado de la emergencia. |

### Recursos de apoyo

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/doctors` | Lista médicos y disponibilidad. |
| `GET` | `/api/dashboard/summary` | Indicadores, cola resumida, médicos y pacientes recientes. |
| `GET` | `/api/health` | Estado del servicio y conexión a PostgreSQL. |

### Ejemplo de registro de emergencia

```http
POST /api/emergencies
Content-Type: application/json
Authorization: Bearer <token>

{
  "patientId": 1,
  "episodeId": 1,
  "priority": "alta",
  "reason": "Dolor torácico opresivo y disnea"
}
```

Si se omite `episodeId`, el backend crea automáticamente un episodio de urgencia.

---

## Reglas de negocio

- La cola se ordena por prioridad (`alta`, `media`, `baja`) y luego por `arrived_at` ascendente.
- Una emergencia finalizada no puede reclasificarse.
- Solo se puede asignar un médico a una emergencia en estado `en_espera`.
- La asignación cambia la emergencia a `en_atencion` y registra `assigned_at`.
- No se puede asignar a un médico que ya tiene una emergencia activa.
- La validación de exclusividad se hace en una transacción con bloqueo de filas y se refuerza con un índice único parcial.
- Solo una emergencia `en_atencion` puede finalizarse.
- Al finalizar se registra `finished_at`, se cierra el episodio asociado y el médico queda disponible.
- Un episodio ya cerrado no puede recibir una nueva emergencia.
- Un episodio no puede tener más de una emergencia.
- La edad del paciente se calcula en el backend y se devuelve lista para la interfaz.

---

## Variables de entorno

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `PORT` | `4000` | Puerto del backend. |
| `NODE_ENV` | `development` | Entorno de ejecución. |
| `DATABASE_URL` | `postgresql://medicore:medicore@localhost:5432/medicore` | Cadena de conexión PostgreSQL. |
| `JWT_SECRET` | `medicore-dev-secret-change-in-production` | Clave de firma JWT. Cambiar en producción. |
| `JWT_EXPIRES_IN` | `8h` | Vigencia del token. |
| `CORS_ORIGIN` | `http://localhost:5173,http://localhost:4000` | Orígenes permitidos; acepta varios separados por coma. |
| `DOCTOR_CAPACITY` | `1` | Capacidad de emergencias simultáneas por médico. |

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm install` | Instala la raíz y, mediante `postinstall`, cliente y servidor. |
| `npm run install:all` | Reinstala dependencias de `client/` y `server/`. |
| `npm run dev` | Inicia API y Vite en paralelo. |
| `npm run build` | Compila el frontend TypeScript + Vite. |
| `npm start` | Inicia el backend (sirve `client/dist` si existe). |
| `npm run db:setup` | Crea la base si falta, aplica esquema y carga seed. |
| `npm run db:reset` | Borra y recrea el esquema con datos ficticios. |

Comandos útiles por aplicación:

```bash
npm --prefix client run typecheck
npm --prefix server run dev
npm --prefix server run db:reset
```

---

## Guion de demostración

1. **Login**
   - Abrir http://localhost:5173.
   - Seleccionar la cuenta **Admisiones** y entrar.

2. **Dashboard**
   - Mostrar indicadores, alerta de prioridad alta, cola resumida y equipo médico.

3. **Pacientes**
   - Ir a **Pacientes**.
   - Buscar por documento o historia clínica.
   - Registrar un paciente nuevo.
   - Abrir su detalle y mostrar alergias, datos clínicos e historial.

4. **Episodio de urgencia**
   - En el detalle, pulsar **Nuevo episodio**.
   - Elegir tipo **Urgencia**, escribir el motivo y crear.
   - Pulsar **Enviar a urgencias**.

5. **Registro de emergencia**
   - En el modal, confirmar el paciente y el episodio preseleccionado.
   - Elegir prioridad **Alta**, describir el motivo y registrar.

6. **Operación de urgencias**
   - Cerrar sesión e ingresar como **Urgencias**.
   - Abrir **Urgencias**.
   - Mostrar el orden de la cola, los filtros y los indicadores.
   - Reclasificar una emergencia si se desea.
   - Asignar un médico disponible a un caso en espera.
   - Mostrar que el médico queda ocupado y que no puede reutilizarse.
   - Finalizar la atención y verificar que el médico vuelve a estar disponible.

7. **Verificación del episodio**
   - Volver al detalle del paciente y confirmar que el episodio quedó cerrado.

8. **Rol médico**
   - Ingresar como **Médico**.
   - Confirmar que no puede registrar pacientes, pero sí reclasificar, asignar y finalizar.

9. **Responsive**
   - Reducir la ventana o usar la vista móvil.
   - Abrir el menú lateral y mostrar el tablero adaptado.

---

## Alcance y decisiones

- **Datos ficticios**: no se usa información real de pacientes.
- **Seguridad académica**: JWT + bcryptjs, sin SSO, refresh tokens, bloqueo por intentos ni auditoría avanzada.
- **Sin ORM**: consultas SQL explícitas para mantener el proyecto pequeño y transparente.
- **Sin framework de UI**: CSS propio para controlar el diseño y evitar dependencias innecesarias.
- **Actualización por polling**: el tablero se refresca cada 25 segundos; no se implementaron WebSockets.
- **Sin paginación**: el volumen de datos de la demo no lo requiere.
- **Docker incluido**: el `Dockerfile` y `docker-compose.yml` están preparados para PostgreSQL + aplicación. La verificación funcional de esta entrega se realizó con PostgreSQL 16 local.
- **Sin commits automáticos de datos**: la base se inicializa de forma idempotente; `db:reset` restaura el estado de demostración.

---

## Preparado para los siguientes sprints

La primera entrega deja varios puntos de extensión:

- `episodes.type` ya contempla `hospitalizacion`.
- `emergencies.notes` está disponible para observaciones clínicas.
- `users.specialty` y `users.active` permiten crecer el catálogo de médicos.
- `DOCTOR_CAPACITY` permite evolucionar la exclusividad del recurso sin cambiar la API.
- El módulo `dashboard` centraliza los indicadores para futuras métricas.
- La estructura modular del backend facilita añadir módulos de hospitalización, farmacia o facturación.
- El flujo de estados de emergencia puede extenderse con nuevas transiciones y auditoría.
- El diseño responsive y los componentes compartidos permiten añadir nuevas pantallas sin rehacer el sistema visual.

---

## Solución de problemas

### `ECONNREFUSED` al conectar a PostgreSQL

Verifica que PostgreSQL esté en ejecución y que `DATABASE_URL` apunte al host, puerto y base correctos.

```bash
npm run db:setup
```

### Error de CORS en producción

Configura `CORS_ORIGIN` con la URL desde la que se abre la aplicación:

```env
CORS_ORIGIN=http://localhost:4000
```

Para varios orígenes:

```env
CORS_ORIGIN=http://localhost:4000,https://midominio.com
```

### El puerto 4000 o 5173 está ocupado

Cambia `PORT` en `.env` o inicia Vite con otro puerto:

```bash
npm --prefix client run dev -- --port 5174
```

Si cambias el puerto del backend, actualiza el proxy de `client/vite.config.ts`.

### Quiero volver al estado inicial de la demo

```bash
npm run db:reset
```

### El login no funciona después de cambiar el seed

Los usuarios se cargan solo si la tabla `users` está vacía. Ejecuta `npm run db:reset` para recrear las cuentas con las contraseñas de demostración.

---

## Licencia

Proyecto académico de uso demostrativo. Los datos incluidos son ficticios.
