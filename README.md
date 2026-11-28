# MediCore

Sistema integral de gestión hospitalaria desarrollado como **versión final académica de los Sprints 1 a 5**. Permite iniciar sesión por roles, administrar pacientes y episodios, operar una cola de urgencias priorizada con asignación de médicos, gestionar hospitalización y camas, registrar atenciones médicas, solicitar exámenes de laboratorio, controlar inventario de farmacia y consultar notificaciones y auditoría básica.

> Proyecto académico. Todos los pacientes, usuarios y registros clínicos son ficticios y tienen fines demostrativos.

---

## Contenido

- [Stack tecnológico](#stack-tecnológico)
- [Funcionalidades implementadas](#funcionalidades-implementadas)
- [Roles y permisos](#roles-y-permisos)
- [Cuentas de demostración](#cuentas-de-demostración)
- [Inicio local (sin Docker)](#inicio-local-sin-docker)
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
| Ejecución | Local con Node.js, npm, PostgreSQL y Git |
| Control de versiones | Git / GitHub |

No se usan librerías de componentes, estado global externo ni ORM. El objetivo es mantener una primera entrega funcional, legible y fácil de ejecutar. Todo corre de forma local, sin contenedores ni servicios externos.

---

## Funcionalidades implementadas

### Sprint 1 — Autenticación, roles y dashboard

- Login con usuario y contraseña.
- Sesión persistida con JWT en `localStorage` y validación mediante `GET /api/auth/me`.
- Rutas protegidas y redirección al login cuando el token no es válido.
- Cuatro roles: Administrador, Admisiones, Médico y Urgencias.
- Sidebar con navegación, identidad del usuario y cierre de sesión.
- Dashboard con indicadores: pacientes, episodios abiertos, emergencias en espera, atenciones activas, médicos y camas disponibles, resultados de laboratorio pendientes y medicamentos con inventario bajo.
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

### Sprint 4 — Hospitalización y atención médica

- Habitaciones y camas con estado **disponible** u **ocupada**.
- Ingreso hospitalario con asignación de cama y apertura automática del episodio.
- Traslado de paciente entre camas y liberación de la cama anterior.
- Alta hospitalaria con liberación de cama y cierre del episodio.
- Registro de atenciones médicas con diagnóstico simulado, observaciones y órdenes médicas.
- Historial de atenciones por paciente.

### Sprint 5 — Servicios de apoyo y control

- **Laboratorio**: solicitud de examen, estado pendiente/en proceso/completado y registro de resultado.
- **Farmacia**: inventario de medicamentos, stock mínimo, entradas y dispensación con validación de stock.
- **Notificaciones internas**: avisos por emergencias de alta prioridad, resultados disponibles, altas e inventario bajo.
- **Auditoría básica**: usuario, acción, módulo, recurso y fecha/hora de las operaciones principales.
- **Concurrencia**: asignación de médicos protegida por transacción, bloqueo `FOR UPDATE` e índice único parcial; el stock de farmacia también se actualiza con bloqueo de fila.

### Fuera de alcance

No se implementan facturación, aseguradoras, proveedores, prescripciones reales, pagos, multi-hospital ni integración con equipos médicos. Son funcionalidades innecesarias para el objetivo académico.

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
| Hospitalizar / trasladar / dar alta | ✅ | ✅ | Solo alta | — |
| Registrar atención médica | ✅ | — | ✅ | — |
| Solicitar exámenes de laboratorio | ✅ | — | ✅ | ✅ |
| Registrar resultados de laboratorio | ✅ | — | ✅ | — |
| Gestionar inventario / dispensar | ✅ | — | Dispensar | — |
| Ver auditoría | ✅ | — | — | — |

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

Los datos iniciales incluyen 4 pacientes, emergencias de ejemplo (alta y media en espera, una en atención y una finalizada), 8 camas con una hospitalización activa, 3 solicitudes de laboratorio y 6 medicamentos con dos ítems en inventario bajo. Quedan dos médicos disponibles para demostrar la asignación de recursos.

---

## Inicio local (sin Docker)

Todo el proyecto se ejecuta directamente en el equipo: **React → REST API → Node.js/Express → PostgreSQL local**. No se usan contenedores ni ningún servicio de virtualización.

### Requisitos

| Herramienta | Versión | Notas |
| --- | --- | --- |
| Node.js | 20 o superior | Probado con Node 22. |
| npm | 10 o superior | Se usa para instalar y ejecutar ambos proyectos. |
| PostgreSQL | 14 o superior | Probado con PostgreSQL 16, instalado y ejecutándose en el equipo. |
| Git | cualquiera | Para clonar y versionar el proyecto. |

No se requiere Docker, Docker Compose ni ninguna otra herramienta de contenedores.

### 1. Instalar y configurar PostgreSQL local

PostgreSQL debe estar instalado y ejecutándose en el equipo.

**Windows**

1. Descarga el instalador desde <https://www.postgresql.org/download/windows/>.
2. Durante la instalación, deja el puerto `5432` y crea un usuario con contraseña (por ejemplo `medicore` / `medicore`).
3. Abre *Services* de Windows y verifica que el servicio **PostgreSQL 18/17/16** esté en estado *Running*.

**macOS**

```bash
brew install postgresql@16
brew services start postgresql@16
```

**Linux (Debian/Ubuntu)**

```bash
sudo apt install postgresql
sudo systemctl enable --now postgresql
```

Comprueba que responde:

```bash
psql -h 127.0.0.1 -U medicore -d postgres -c "SELECT version();"
```

Crea el rol y la base de datos que usará la aplicación (si aún no existen):

```sql
CREATE ROLE medicore WITH LOGIN PASSWORD 'medicore' CREATEDB;
CREATE DATABASE medicore OWNER medicore;
```

> El permiso `CREATEDB` es necesario para que `npm run db:setup` pueda crear la base de datos automáticamente.

### 2. Configurar variables de entorno

Copia el archivo de ejemplo del backend:

```powershell
Copy-Item .env.example .env      # Windows PowerShell
```

```bash
cp .env.example .env             # macOS / Linux
```

Ajusta las credenciales si tu instalación local es diferente:

```env
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=medicore
PGUSER=medicore
PGPASSWORD=medicore
```

Opcionalmente copia también el archivo de ejemplo del frontend:

```powershell
Copy-Item client\.env.example client\.env
```

```env
VITE_API_URL=http://localhost:4000/api
```

Si no creas `client/.env`, el frontend usa el proxy interno de Vite (`/api`), que reenvía las peticiones al backend en `http://localhost:4000`. Ambas opciones funcionan en local.

### 3. Instalar dependencias

```bash
npm install
```

El `postinstall` de la raíz instala automáticamente las dependencias de `client/` y `server/`.

### 4. Preparar la base de datos

Con PostgreSQL ya en ejecución:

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

### 5. Iniciar el entorno de desarrollo

```bash
npm run dev
```

| Servicio | URL |
| --- | --- |
| Frontend (Vite) | http://localhost:5173 |
| API REST | http://localhost:4000 |
| Health check | http://localhost:4000/api/health |

Vite redirige las peticiones `/api` al backend en el puerto 4000.

### 6. Restaurar datos de demostración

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
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=medicore
PGUSER=medicore
PGPASSWORD=una-clave-segura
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
├─ .env.example                # Variables de entorno del backend
├─ client/.env.example         # Variables de entorno del frontend
└─ package.json                # Scripts de orquestación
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
| `rooms` / `beds` | Habitaciones y camas con disponibilidad. |
| `hospitalizations` | Ingresos, traslados y altas hospitalarias. |
| `medical_attentions` | Diagnóstico simulado, observaciones y órdenes médicas. |
| `lab_requests` | Solicitudes de laboratorio y resultados. |
| `medications` | Inventario de medicamentos y stock mínimo. |
| `medication_movements` | Entradas y salidas de farmacia. |
| `notifications` | Avisos internos del sistema. |
| `audit_log` | Usuario, acción, módulo, recurso y fecha/hora. |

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

### Hospitalización y atenciones

| Método | Ruta | Roles | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/hospitalization/board` | Todos | Mapa de camas, ocupación y pacientes hospitalizados. |
| `POST` | `/api/hospitalization/admit` | Admin, Admisiones | Ingresa un paciente en una cama disponible. |
| `POST` | `/api/hospitalization/:id/transfer` | Admin, Admisiones | Traslada a otra cama disponible. |
| `POST` | `/api/hospitalization/:id/discharge` | Admin, Admisiones, Médico | Registra el alta y libera la cama. |
| `GET` | `/api/attentions?patientId=&episodeId=` | Todos | Lista atenciones médicas. |
| `POST` | `/api/attentions` | Admin, Médico | Registra diagnóstico, observaciones y órdenes. |

### Laboratorio y farmacia

| Método | Ruta | Roles | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/lab?status=&patientId=` | Todos | Lista solicitudes de laboratorio. |
| `POST` | `/api/lab` | Admin, Médico, Urgencias | Crea una solicitud de examen. |
| `PATCH` | `/api/lab/:id` | Admin, Médico | Cambia estado y registra resultado. |
| `GET` | `/api/pharmacy/medications` | Todos | Lista inventario y stock mínimo. |
| `POST` | `/api/pharmacy/medications` | Admin | Agrega un medicamento. |
| `POST` | `/api/pharmacy/medications/:id/movements` | Admin, Médico | Registra entrada o dispensación. |
| `GET` | `/api/pharmacy/movements` | Todos | Lista movimientos recientes. |

### Notificaciones, auditoría y apoyo

| Método | Ruta | Roles | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/notifications?unread=1` | Todos | Lista notificaciones internas. |
| `PATCH` | `/api/notifications/:id/read` | Todos | Marca una notificación como leída. |
| `POST` | `/api/notifications/read-all` | Todos | Marca todas como leídas. |
| `GET` | `/api/audit` | Admin | Últimas acciones registradas. |
| `GET` | `/api/doctors` | Todos | Lista médicos y disponibilidad. |
| `GET` | `/api/dashboard/summary` | Todos | Indicadores, cola, médicos, camas y servicios. |
| `GET` | `/api/health` | Público | Estado del servicio y conexión a PostgreSQL. |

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
- Una cama solo puede tener una hospitalización activa y un paciente solo puede estar hospitalizado una vez.
- El alta libera la cama y cierra el episodio de hospitalización.
- Una solicitud de laboratorio completada requiere un resultado.
- Una dispensación no puede dejar el stock en negativo; la actualización se hace con bloqueo de fila.
- Cuando el stock queda en o por debajo del mínimo se genera una notificación interna.
- Las acciones principales registran auditoría con usuario, acción, módulo, recurso y fecha/hora.

---

## Variables de entorno

### Backend (archivo `.env` en la raíz)

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `PORT` | `4000` | Puerto del servidor API. |
| `NODE_ENV` | `development` | Entorno de ejecución. |
| `PGHOST` | `127.0.0.1` | Host del PostgreSQL local. Usa `127.0.0.1` para evitar ambigüedades de resolución IPv6; `localhost` también es válido. |
| `PGPORT` | `5432` | Puerto del PostgreSQL local. |
| `PGDATABASE` | `medicore` | Nombre de la base de datos. |
| `PGUSER` | `medicore` | Usuario de PostgreSQL. |
| `PGPASSWORD` | `medicore` | Contraseña de PostgreSQL. |
| `DATABASE_URL` | *(sin definir)* | Cadena de conexión completa. Si se define, tiene prioridad sobre las variables `PG*`. |
| `JWT_SECRET` | `medicore-dev-secret-change-in-production` | Clave de firma JWT. Cambiar en producción. |
| `JWT_EXPIRES_IN` | `8h` | Vigencia del token. |
| `CORS_ORIGIN` | `http://localhost:5173,http://localhost:4000` | Orígenes permitidos; acepta varios separados por coma. |
| `DOCTOR_CAPACITY` | `1` | Capacidad de emergencias simultáneas por médico. |

### Frontend (archivo `client/.env`)

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | URL base de la API. Si se define (por ejemplo `http://localhost:4000/api`), el frontend llama directamente al backend. Si se omite, se usa el proxy de Vite hacia `http://localhost:4000`. |

> El proxy de Vite se puede redirigir con `VITE_API_PROXY_TARGET` en `client/.env` (por ejemplo `http://localhost:4100`) si el backend escucha en otro puerto.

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

8. **Hospitalización**
   - Abrir **Hospitalización** como **Admisiones**.
   - Ingresar un paciente en una cama disponible.
   - Trasladarlo a otra cama y registrar el alta.

9. **Laboratorio y farmacia**
   - Como **Médico**, abrir **Laboratorio**, crear una solicitud y registrar un resultado.
   - Abrir **Farmacia**, registrar una salida y comprobar la alerta de inventario bajo.

10. **Notificaciones y auditoría**
    - Abrir **Notificaciones** y marcar los avisos como leídos.
    - Como **Administrador**, abrir **Auditoría** y revisar las acciones registradas.

11. **Rol médico**
    - Confirmar que no puede registrar pacientes, pero sí reclasificar, asignar, finalizar y registrar atenciones.

12. **Responsive**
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
- **Solo ejecución local**: no se usan contenedores, Docker ni servicios de virtualización. El flujo es React → REST API → Node.js/Express → PostgreSQL instalado en el equipo.
- **Sin commits automáticos de datos**: la base se inicializa de forma idempotente; `db:reset` restaura el estado de demostración.

---

## Puntos de extensión

La versión final deja varios puntos de crecimiento sin cambiar la arquitectura:

- `DOCTOR_CAPACITY` permite evolucionar la exclusividad del recurso sin cambiar la API.
- El módulo `dashboard` centraliza los indicadores para futuras métricas.
- La estructura modular del backend facilita añadir facturación o proveedores si se requieren.
- El flujo de estados puede extenderse con nuevas transiciones y reglas de negocio.
- El diseño responsive y los componentes compartidos permiten añadir nuevas pantallas sin rehacer el sistema visual.

---

## Solución de problemas

### `ECONNREFUSED` al conectar a PostgreSQL

Verifica que el servicio de PostgreSQL esté en ejecución y que las variables `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` y `PGPASSWORD` apunten al servidor local correcto.

```bash
npm run db:setup
```

En Windows puedes comprobar el estado del servicio con:

```powershell
Get-Service postgresql*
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

El backend siempre acepta el propio origen (cuando Express sirve la SPA en el mismo puerto), por lo que en la ejecución local no es necesario cambiar `CORS_ORIGIN`.

### Error de autenticación de PostgreSQL (`28P01`)

Significa que el servidor respondió con el rol o la contraseña equivocados. Comprueba dos cosas:

1. Que `PGUSER` y `PGPASSWORD` correspondan al rol creado (`CREATE ROLE medicore ...`).
2. Que no haya **otro** PostgreSQL escuchando en el mismo puerto. Si existe más de una instancia, `localhost` puede resolverse por IPv6 (`::1`) y llegar a un servidor distinto. Usa `PGHOST=127.0.0.1` para forzar la conexión IPv4 al servidor local correcto.

Para ver quién ocupa el puerto en Windows:

```powershell
Get-NetTCPConnection -LocalPort 5432 -State Listen
```

### El puerto 5432 está ocupado por otra instalación

Detén el servicio PostgreSQL antiguo o cambia `PGPORT` en `.env` (por ejemplo `PGPORT=5433`) y ajusta el acceso con `psql -p 5433`.

### El puerto 4000 o 5173 está ocupado

Cambia `PORT` en `.env` o inicia Vite con otro puerto:

```bash
npm --prefix client run dev -- --port 5174
```

Si cambias el puerto del backend, actualiza `client/.env` (`VITE_API_URL` y `VITE_API_PROXY_TARGET`).

### Quiero volver al estado inicial de la demo

```bash
npm run db:reset
```

### El login no funciona después de cambiar el seed

Los usuarios se cargan solo si la tabla `users` está vacía. Ejecuta `npm run db:reset` para recrear las cuentas con las contraseñas de demostración.

---

## Licencia

Proyecto académico de uso demostrativo. Los datos incluidos son ficticios.
