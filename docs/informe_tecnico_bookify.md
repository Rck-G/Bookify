# Informe Técnico — Bookify Biblioteca Digital

**Integrantes:** Julcamoro Pairazaman Rick Greeg
                 Casanova Fernandez Karla Patricia
                 Farias Arbildo Franklin
                 Mendoza Huancajulca Juan Miguel
                 Vegas Gutierrez Irwin

**Docente:** Christian David Velasquez Diaz  
**Curso:** Desarrollo de Interfaces I  
**Software de desarrollo:** Visual Studio Code

---

## 1. Descripción y objetivo

**Bookify** es una aplicación web full-stack de gestión bibliotecaria diseñada para simplificar la consulta del catálogo y la circulación de ejemplares. Desde una interfaz web limpia y responsiva conectada a una API REST, el sistema permite explorar libros con disponibilidad en tiempo real, iniciar sesión según rol, solicitar préstamos, registrar devoluciones, reservar libros agotados y administrar libros, usuarios y métricas generales.

La solución está dividida en un frontend estático ligero y un backend modular construido con **Node.js** y **Express**, aplicando Programación Orientada a Objetos (encapsulamiento con campos privados `#tabla` y `#pk`, y herencia en `src/models/`) y utilizando SQLite mediante el módulo integrado **`node:sqlite`** para persistencia local.

---

## 2. Tecnologías

- **Frontend:** HTML5, CSS3 y JavaScript vanilla (sin frameworks externos).
- **Backend:** Node.js 22.5+, Express y arquitectura por capas con POO (`BaseModel`, `BookModel`, `UserModel`).
- **Base de datos:** SQLite integrado mediante `node:sqlite` (`DatabaseSync` en modo WAL).
- **Concurrencia:** `worker_threads` para cálculo de indicadores en segundo plano.
- **Asincronía:** Promesas, `async/await`, `Promise.all` y `fs.promises`.
- **Pruebas:** Node.js Test Runner (`node:test`) y solicitudes HTTP mediante Fetch API.

---

## 3. Organización del proyecto

La estructura real del repositorio está organizada por responsabilidades entre frontend, backend, pruebas, documentación y evidencias:

```text
Bookify/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                   # Conexión SQLite, esquema, índices y usuarios semilla
│   │   │   └── seedBooks.js            # Carga inicial idempotente de 50 libros por categorías
│   │   ├── models/
│   │   │   ├── BaseModel.js            # Clase base con encapsulamiento (#tabla, #pk)
│   │   │   ├── BookModel.js            # Herencia (extends BaseModel) para catálogo y categorías
│   │   │   └── UserModel.js            # Herencia (extends BaseModel) para gestión de usuarios
│   │   ├── controllers/
│   │   │   ├── auth.controller.js      # Registro público de miembros, inicio de sesión y perfil
│   │   │   ├── books.controller.js     # Catálogo paginado, categorías y CRUD de libros
│   │   │   ├── loans.controller.js     # Préstamos, devoluciones, reservas y métricas del panel
│   │   │   └── users.controller.js     # Gestión y desactivación lógica de usuarios
│   │   ├── middlewares/
│   │   │   ├── auth.js                 # Verificación de token HMAC-SHA256 y control de roles
│   │   │   ├── errorHandler.js         # Manejo centralizado de errores HTTP y asíncronos
│   │   │   └── validator.js            # Validación de campos obligatorios, IDs y formatos
│   │   ├── routes/
│   │   │   ├── auth.routes.js          # Endpoints de autenticación (/api/auth)
│   │   │   ├── books.routes.js         # Endpoints de catálogo, categorías y CRUD (/api/books)
│   │   │   ├── loans.routes.js         # Endpoints de préstamos, devoluciones, reservas y panel
│   │   │   └── users.routes.js         # Endpoints administrativos de usuarios (/api/users)
│   │   ├── utils/
│   │   │   ├── fileSyncLogger.js       # Registro de eventos en auditoria.log (sync y async)
│   │   │   └── reportWorker.js         # Worker Thread para cálculo de estadísticas del panel
│   │   └── app.js                      # Servidor Express, middlewares globales y archivos estáticos
│   ├── tests/
│   │   └── api.test.js                 # Suite automatizada de 16 pruebas de integración
│   ├── .env.example                    # Plantilla de variables de entorno
│   ├── auditoria.log                   # Bitácora de auditoría del sistema
│   ├── database.sqlite                 # Base de datos SQLite local
│   └── package.json                    # Dependencias y scripts (start, verify, test:coverage)
├── docs/
│   ├── Bookify_Biblioteca Digital.pptx # Presentación del proyecto
│   ├── diagrama-er.png                 # Diagrama entidad-relación (notación Crow's Foot)
│   ├── estructura                      # Estructura del proyecto
│   ├── informe_tecnico_bookify.md      # Documentación técnica del proyecto en formato md
│   ├── Informe_Tecnico_Bookify.docx    # Documentación técnica del proyecto en formato docx
│   └── schema.sql                      # Esquema SQL de referencia
├── evidencias/                         # Capturas del código fuente y ejecución de pruebas
├── frontend/
│   ├── css/
│   │   └── styles.css                  # Diseño visual, variables de tema (claro/oscuro) y toast
│   ├── js/
│   │   └── app.js                      # Navegación, filtros, sesión, modales, CRUD y portadas
│   └── index.html                      # Estructura principal, vistas y modales de la aplicación
├── .gitignore
└── README.md                           # Guía de instalación, uso y credenciales de prueba
```

---

## 4. Modelo entidad-relación y base de datos

El modelo relacional se compone de cuatro entidades principales con integridad referencial activada (`PRAGMA foreign_keys = ON`):

- **`USERS`:** identificador, nombre completo, correo único, teléfono opcional, hash de contraseña (`scrypt`), rol (`admin`, `librarian`, `member`) y estado (`active`, `inactive`).
- **`BOOKS`:** identificador, título, autor, ISBN único, categoría, descripción y control de inventario (`total_copies` y `available_copies`).
- **`LOANS`:** relación entre `user_id` y `book_id`, estado (`active`, `returned`), fecha límite (`due_date`) y fecha de devolución (`returned_at`).
- **`RESERVATIONS`:** relación entre `user_id` y `book_id`, estado (`active`, `fulfilled`, `cancelled`) y fecha de expiración (`expires_at`).

**Relaciones:** `USERS 1:N LOANS`, `BOOKS 1:N LOANS`, `USERS 1:N RESERVATIONS` y `BOOKS 1:N RESERVATIONS`. El diagrama entidad-relación con notación Crow's Foot se encuentra en `docs/diagrama-er.png` y la definición SQL de referencia en `docs/schema.sql`.

---

## 5. API REST y operaciones CRUD

| Recurso    | Método         | Ruta                              | Acceso / Resultado                                                    |
| :--------- | :------------- | :-------------------------------- | :-------------------------------------------------------------------- |
| Libros     | `GET`          | `/api/books`                      | Público — Catálogo paginado, búsqueda y filtros                       |
| Categorías | `GET`          | `/api/books/categories`           | Público — Listado de categorías distintas del catálogo                |
| Libro      | `GET`          | `/api/books/:id`                  | Público — Detalle de un ejemplar                                      |
| Libros     | `POST`         | `/api/books`                      | Admin / bibliotecario — Registro de nuevo libro                       |
| Libro      | `PUT`          | `/api/books/:id`                  | Admin / bibliotecario — Actualización de datos o copias               |
| Libro      | `DELETE`       | `/api/books/:id`                  | Admin / bibliotecario — Eliminación si no tiene historial asociado    |
| Usuarios   | `GET`          | `/api/users`                      | Admin / bibliotecario — Listado administrativo de usuarios            |
| Usuario    | `POST`         | `/api/users`                      | Admin / bibliotecario — Alta de usuario con contraseña protegida      |
| Usuario    | `PUT`          | `/api/users/:id`                  | Admin / bibliotecario — Actualización de datos, rol o estado          |
| Usuario    | `DELETE`       | `/api/users/:id`                  | Admin / bibliotecario — Desactivación lógica para conservar historial |
| Préstamos  | `GET` / `POST` | `/api/loans`                      | Autenticado — Consulta y registro de préstamo                         |
| Devolución | `PUT`          | `/api/loans/:id/return`           | Propietario / personal — Marca devolución y repone stock              |
| Reservas   | `GET` / `POST` | `/api/reservations`               | Autenticado — Consulta y solicitud de reserva                         |
| Reserva    | `DELETE`       | `/api/reservations/:id`           | Propietario / personal — Cancelación de reserva                       |
| Panel      | `GET`          | `/api/dashboard`                  | Admin / bibliotecario — Indicadores generales y actividad reciente    |
| Registro   | `POST`         | `/api/auth/register`             | Público — Crea exclusivamente cuentas con rol `member` y abre sesión  |
| Sesión     | `POST` / `GET` / `PUT` | `/api/auth/login`, `/api/auth/me` | Inicio de sesión, consulta y actualización del perfil autenticado |

---

## 6. Flujo de funcionamiento entre frontend y backend

1. El navegador carga `frontend/index.html`, `styles.css` y `app.js` servidos desde Express.
2. Al iniciar, `app.js` consulta `GET /api/books/categories` y `GET /api/books` con los parámetros de página, búsqueda, categoría y disponibilidad; dibuja las tarjetas del catálogo y resuelve las portadas intentando cargar la carátula por ISBN desde Open Library, con respaldo editorial SVG automático si no existe imagen externa.
3. Un visitante puede crear una cuenta desde el formulario de registro; `POST /api/auth/register` valida los datos, comprueba que el correo no esté registrado, asigna obligatoriamente el rol `member`, guarda la contraseña con `scrypt` y devuelve token y perfil para iniciar sesión automáticamente.
4. Cuando un usuario inicia sesión mediante `POST /api/auth/login`, el backend valida las credenciales, firma un token y lo devuelve; el frontend lo almacena en `localStorage` y lo envía en la cabecera `Authorization: Bearer <token>`.
5. Express ejecuta los middlewares globales, verifica sesión y rol (`auth.js`), valida los datos de entrada (`validator.js`) y delega la petición al controlador y a los modelos POO (`BookModel`, `UserModel` que heredan de `BaseModel`).
6. Las operaciones de préstamo y devolución (`loans.controller.js`) ejecutan transacciones SQL (`BEGIN TRANSACTION`, `COMMIT`, `ROLLBACK`) para garantizar que el registro del préstamo y el inventario (`available_copies`) se actualicen de forma atómica.
7. El servidor responde en formato JSON y la interfaz actualiza las vistas, tablas o notificaciones flotantes (`toast`) sin recargar la página.

---

## 7. Sincronía, asincronía y concurrencia

- **Operaciones síncronas al iniciar:** `inicializarAuditoriaSync()` prepara el archivo de auditoría durante el arranque del servidor.
- **Escritura asíncrona en ejecución:** `registrarEventoAsync()` utiliza `fs.promises.appendFile` para registrar eventos en `auditoria.log` sin detener el flujo de peticiones.
- **Controladores asíncronos y coordinación:** se utiliza `async/await` junto con `asyncHandler` para propagar errores al middleware central, y `Promise.all` para agrupar consultas independientes en el panel.
- **Worker Thread (`reportWorker.js`):** delega el cálculo de indicadores (total de libros, ejemplares, copias disponibles, préstamos activos y vencidos) a un hilo secundario mediante `worker_threads`.
- **Precisión técnica sobre SQLite:** dado que la conexión emplea `DatabaseSync` de `node:sqlite`, las sentencias SQL individuales se ejecutan de forma síncrona sobre el archivo local; el Worker Thread desacopla el procesamiento estadístico del hilo principal.

---

## 8. Seguridad e integridad de datos

- **Protección de contraseñas:** cifrado con `scrypt` y sal aleatoria de 16 bytes, con verificación en tiempo constante (`crypto.timingSafeEqual`).
- **Autenticación por token:** tokens firmados con **HMAC-SHA256** y vigencia de 8 horas.
- **Autorización por roles:** separación estricta entre `admin`, `librarian` y `member`; los miembros solo pueden operar sobre sus propios préstamos y reservas.
- **Prevención de inyección SQL:** todas las consultas emplean marcadores parametrizados (`?`).
- **Integridad de inventario e historial:** restricciones `CHECK` en copias totales/disponibles, transacciones en préstamos/devoluciones, bloqueo de eliminación en libros con historial y desactivación lógica de usuarios.

---

## 9. Plan de pruebas y resultados de verificación

La suite `backend/tests/api.test.js` ejecuta **16 pruebas de integración** usando el corredor nativo de Node.js (`node:test`) contra una base SQLite temporal aislada.

| Caso | Qué se comprueba | Resultado |
| :--- | :--- | :--- |
| `0. GET /api/health` | Disponibilidad y estado operativo de la API. | **Aprobado** (`200 OK`) |
| `1. GET /books` | Listado paginado del catálogo de libros. | **Aprobado** (`200 OK`) |
| `2. POST /books` (validación) | Rechazo cuando faltan campos obligatorios. | **Aprobado** (`400 Bad Request`) |
| `3. POST /books` | Creación de un nuevo libro con inventario inicial. | **Aprobado** (`201 Created`) |
| `4. PUT /books/:id` | Actualización de información de un libro existente. | **Aprobado** (`200 OK`) |
| `4.5 POST /auth/register` | Registro público, rol `member` obligatorio, emisión de token y consulta/actualización del perfil. | **Aprobado** (`201 / 200 OK`) |
| `4.6 POST /auth/register` | Rechazo de correo duplicado y contraseña débil. | **Aprobado** (`409 / 400`) |
| `5. POST /users` | Alta administrativa de un usuario. | **Aprobado** (`201 Created`) |
| `5.5 Autorización` | Un miembro no puede consultar usuarios ni crear libros. | **Aprobado** (`403 Forbidden`) |
| `6. PUT /users/:id` | Actualización administrativa de perfil/estado. | **Aprobado** (`200 OK`) |
| `7. POST /loans` y `PUT /loans/:id/return` | Registro de préstamo, descuento de stock, devolución y reposición. | **Aprobado** (`201 / 200 OK`) |
| `7.5 POST /loans` | Dos solicitudes simultáneas con un solo ejemplar: una se acepta y otra se rechaza, sin stock negativo. | **Aprobado** (`201 / 409`) |
| `7.8 Usuarios` | Impide desactivar la propia cuenta de administrador. | **Aprobado** (`400 Bad Request`) |
| `8. GET /dashboard` | Cálculo de métricas del panel mediante `Worker Thread`. | **Aprobado** (`200 OK`) |
| `9. DELETE /users/:id` | Desactivación lógica de usuario preservando trazabilidad. | **Aprobado** (`200 OK`) |
| `10. DELETE /books/:id` | Protección de historial y eliminación segura sin relaciones. | **Aprobado** (`409 / 200 OK`) |

### Resumen de ejecución y cobertura

Al ejecutar `npm run verify` y `npm run test:coverage` en `backend/`:

- **Resultado de pruebas:** **16 ejecutadas, 16 aprobadas, 0 fallidas** en la última ejecución de `npm run verify`.
- **Cobertura actual:** **88.22 % en líneas**, **59.93 % en ramas** y **85.29 % en funciones**, según la última ejecución de `npm run test:coverage`.

---

## 10. Instalación, ejecución y credenciales

### Requisitos previos

- **Node.js 22.5** o superior.

### Pasos de ejecución local

```bash
cd backend
npm ci
Copy-Item .env.example .env
npm start
```

_(En Linux/macOS usar `cp .env.example .env`. Antes de pasar a producción, configurar `JWT_SECRET` en `.env` con al menos 32 caracteres aleatorios)._

Abrir en el navegador: **`http://localhost:3000`**

### Credenciales de demostración

- **Administrador:** `admin@bookify.pe` / `Admin1234!`
- **Miembro:** `lector@bookify.pe` / `Lector1234!`

---

## 11. Conclusiones y mejoras futuras

**Bookify** consolida una arquitectura web clara y modular que cubre el ciclo completo de gestión de una biblioteca digital: consulta de catálogo con filtros y portadas resilientes, control de acceso por roles, préstamos y devoluciones transaccionales, reservas, auditoría y cálculo de indicadores en segundo plano. La última ejecución de `npm run verify` confirmó 16 pruebas aprobadas y 0 fallidas. La cobertura medida en esta versión es de 88.22 % en líneas, 59.93 % en ramas y 85.29 % en funciones.

Como mejoras futuras, se plantea ampliar las pruebas sobre escenarios de concurrencia simultánea y casos borde de errores, incorporar notificaciones automáticas por vencimiento de préstamos y preparar el despliegue en producción con respaldos programados de la base de datos.

---

## 12. Registro público y gestión de miembros (actualización)

Se incorporó un flujo de inscripción para que una persona pueda convertirse en miembro sin necesitar que un administrador cree previamente su cuenta.

### Flujo desde la interfaz

1. El visitante abre **Ingresar** y selecciona **Crear una cuenta de miembro**.
2. Completa nombre, correo, teléfono opcional, contraseña y confirmación.
3. El frontend verifica que ambas contraseñas coincidan y envía los datos a `POST /api/auth/register`.
4. El backend normaliza nombre y correo, valida longitudes y formato, comprueba la disponibilidad del correo y crea la cuenta.
5. El servidor establece `role = 'member'` directamente; ignora cualquier intento de asignar privilegios desde el cliente.
6. Se devuelve un token y los datos públicos del nuevo miembro. La interfaz guarda el token y carga el perfil para iniciar la sesión inmediatamente.

### Endpoints relacionados

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| `POST` | `/api/auth/register` | Público | Registro de un miembro nuevo |
| `POST` | `/api/auth/login` | Público | Inicio de sesión |
| `GET` | `/api/auth/me` | Autenticado | Consulta del perfil propio |
| `PUT` | `/api/auth/me` | Autenticado | Actualización del nombre, correo, teléfono y contraseña propia |

La gestión administrativa continúa disponible en `/api/users`, restringida al personal autorizado. El registro público no puede crear bibliotecarios ni administradores.

### Actualización de base de datos

La tabla `users` incorpora `phone TEXT DEFAULT ''`. Durante el inicio, `db.js` consulta `PRAGMA table_info(users)` y ejecuta `ALTER TABLE` únicamente si la columna no existe. Así se mantiene la información previa de la base SQLite y no se requiere borrar ni recrear la base de datos.

### Verificación realizada

Se añadieron dos pruebas de integración: registro correcto con rol miembro y token; y rechazo de correo duplicado y contraseña inferior al mínimo. La ejecución final de `npm run verify` completó la revisión sintáctica y las **16 pruebas aprobadas, 0 fallidas**.

## 13. Revisión y mejoras pendientes para una futura versión

La entrega cubre el registro, autenticación, catálogo, préstamos, reservas y administración. Para una puesta en producción real convendría añadir verificación de correo, recuperación de contraseña, limitación de intentos de inicio de sesión y registro, política de privacidad y términos de uso, copias de seguridad automáticas, despliegue HTTPS y pruebas específicas de concurrencia. Estas mejoras se consideran recomendaciones futuras y no se presentan como funcionalidades ya implementadas.


## 10. Revisión frente a la rúbrica y mejoras verificadas

La revisión técnica se organizó con los cuatro criterios de la rúbrica de Evaluación Final de Desarrollo de Interfaces 1: experiencia de usuario, funcionalidad dinámica en JavaScript, modularidad/eficiencia reactiva y bases de datos.

### Mejoras aplicadas en esta versión

- **Concurrencia e integridad:** las operaciones de préstamo, devolución y reserva se ejecutan mediante `db.transaction()`, que utiliza `BEGIN IMMEDIATE` y una función de trabajo síncrona. Las validaciones de existencia, disponibilidad y duplicidad se realizan dentro de la misma transacción. La prueba simultánea confirma que, con un ejemplar, dos solicitudes concurrentes no pueden generar dos préstamos.
- **Inicialización idempotente:** las cuentas de demostración de administrador y miembro se comprueban por separado. Si una base existente ya tiene administrador pero no miembro de demostración, se crea únicamente el miembro faltante.
- **Esquema documentado:** `docs/schema.sql` incluye el campo `phone` de `users`, alineado con el esquema que crea la aplicación.
- **Pruebas ampliadas:** la suite contiene 16 pruebas de integración. Última ejecución: 16 aprobadas y 0 fallidas.

### Resultado de cobertura

| Métrica | Resultado |
|---|---:|
| Líneas | 88.22 % |
| Ramas | 59.93 % |
| Funciones | 85.29 % |

La cobertura refleja únicamente los recorridos automatizados incluidos. Para fortalecer la evidencia de nivel sobresaliente se recomienda ampliar pruebas de ramas negativas de validación, permisos por rol, errores de base de datos, cancelación de reservas y límites de inventario.

### Evidencias de código y flujo

Las capturas de `evidencias/codigo/` se organizan para documentar: estructura HTML, estilos, lógica de interfaz, servidor Express, conexión y esquema SQLite, rutas, controladores, validación/autenticación, concurrencia, Worker Threads y ejecución de pruebas. Cada captura debe presentarse junto con la explicación de la responsabilidad del archivo y el flujo que demuestra; no debe interpretarse una captura aislada como prueba de que toda la funcionalidad está libre de errores.

### Correspondencia con los criterios de la rúbrica

- **Experiencia de usuario:** catálogo con búsqueda, filtros, paginación, estados vacíos, modo claro/oscuro, formularios con etiquetas y vistas adaptables. Como mejora adicional antes de exposición, verificar navegación solo con teclado, foco visible y lector de pantalla en los modales.
- **JavaScript dinámico:** eventos de formulario, filtros, navegación, renderizado de listas, condicionales, arreglos y manejo de errores asíncronos.
- **Modularidad y eficiencia reactiva:** rutas, controladores, modelos heredados de `BaseModel`, campos privados, middleware, promesas, `async/await`, callbacks y `Worker Threads`.
- **Bases de datos:** cuatro tablas relacionadas, claves foráneas, índices, consultas parametrizadas, modo WAL, transacciones y validación de inventario. `DatabaseSync` es síncrono; las transacciones se mantienen como bloques atómicos y el cálculo intensivo de métricas se deriva al Worker.

### Límites y mejoras futuras

La aplicación utiliza SQLite local, apropiado para la demostración académica y un despliegue de una sola instancia con carga moderada. Para una plataforma de alta demanda o varias instancias se recomienda migrar a PostgreSQL/SQL Server, agregar limitación de intentos de autenticación persistente, recuperación y verificación de correo, copias de seguridad programadas y pruebas de carga multi-proceso.

La rúbrica indica modalidad individual. El informe y la presentación conservan los nombres que ya figuraban en los documentos de origen; confirmar con el docente si deben mantenerse o ajustarse antes de entregar.
