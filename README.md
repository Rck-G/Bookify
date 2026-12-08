# Bookify — Biblioteca Digital

Aplicación web full-stack para explorar el catálogo, crear una cuenta de miembro, autenticarse, solicitar préstamos, devolver libros, reservar ejemplares agotados y administrar usuarios. Incluye API REST, persistencia SQLite con carga inicial de 50 libros, portadas dinámicas con respaldo SVG, modo claro/oscuro, auditoría, concurrencia mediante `worker_threads`, pruebas automatizadas y documentación de entrega.

## 1. Requisitos

- Windows 10/11, macOS o Linux.
- **Node.js 22.5.0 o superior** (recomendado Node.js 22 LTS actualizado).
- npm incluido con Node.js.
- Visual Studio Code (recomendado para editar y exponer el proyecto).

Verifica las versiones:

```bash
node --version
npm --version
```

## 2. Instalación y ejecución

Abre una terminal en la carpeta del proyecto y ejecuta:

```bash
cd backend
npm ci
```

Crea tu archivo de entorno a partir de la plantilla:

**PowerShell (Windows):**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Abre `backend/.env` y reemplaza `JWT_SECRET` por una cadena aleatoria privada de al menos 32 caracteres. Para iniciar en modo local:

```bash
npm start
```

Abre `http://localhost:3000` en el navegador. La base de datos SQLite (con migración automática del teléfono, siembra idempotente de 50 libros y cuentas semilla), el archivo `auditoria.log` y los archivos de apoyo se crean o inicializan automáticamente.

Modo desarrollo con reinicio automático:

```bash
npm run dev
```

## 3. Cuentas de demostración

| Perfil        | Correo            | Contraseña  |
| ------------- | ----------------- | ----------- |
| Administrador | admin@bookify.pe  | Admin1234!  |
| Miembro       | lector@bookify.pe | Lector1234! |

Recuerda cambiar estas credenciales y el secreto JWT antes de desplegar el proyecto fuera de un entorno académico. Las contraseñas nuevas se almacenan con `scrypt` y sal aleatoria. Los hashes SHA-256 de instalaciones anteriores se actualizan al formato `scrypt` después de un inicio de sesión válido.

## 4. Registro de nuevos miembros

Cualquier visitante puede seleccionar **Crear una cuenta de miembro** desde la ventana de inicio de sesión. El formulario solicita nombre completo, correo, teléfono opcional, contraseña y confirmación. Al completar el registro correctamente, Bookify crea la cuenta con rol `member`, inicia la sesión automáticamente y permite solicitar préstamos y reservas.

El endpoint público es `POST /api/auth/register`. El rol no se recibe desde el navegador: el servidor asigna siempre `member`. Los correos duplicados se rechazan y las contraseñas se guardan con `scrypt`. El miembro puede actualizar sus datos mediante `PUT /api/auth/me` con autenticación.

El personal conserva la opción administrativa de alta de usuarios desde el panel. Esa opción está protegida por los roles `admin` y `librarian`; solo un administrador puede crear o asignar otro administrador.

## 5. Pruebas y verificación

Desde `backend`:

```bash
npm run check
npm test
```

Para obtener el resumen de cobertura nativo de Node.js:

```bash
npm run test:coverage
```

También puedes ejecutar ambos pasos de verificación con:

```bash
npm run verify
```

La suite (`backend/tests/api.test.js`) valida 16 recorridos de integración: salud de API, catálogo, validación, creación y actualización de libros y usuarios, registro público y actualización de perfil de miembros, rechazo de correos duplicados y contraseñas débiles, autenticación, préstamos, devoluciones, métricas mediante Worker Thread, desactivación lógica, control de permisos, protección de la última cuenta administradora, concurrencia de inventario y protección del historial (16 pruebas aprobadas, 0 fallidas en la última ejecución). Cobertura actual: 88.22 % en líneas, 59.93 % en ramas y 85.29 % en funciones.

## 6. Endpoints principales

Todas las rutas comienzan con `/api`.

| Recurso       | Método     | Ruta                   | Acceso                                          |
| ------------- | ---------- | ---------------------- | ----------------------------------------------- |
| Salud         | GET        | `/health`              | Público                                         |
| Autenticación | POST       | `/auth/login`          | Público                                         |
| Registro      | POST       | `/auth/register`       | Público; crea exclusivamente miembros           |
| Perfil        | GET / PUT  | `/auth/me`             | Autenticado; consulta y actualización propia    |
| Libros        | GET        | `/books`, `/books/:id` | Público                                         |
| Libros        | POST       | `/books`               | Admin / bibliotecario                           |
| Libros        | PUT        | `/books/:id`           | Admin / bibliotecario                           |
| Libros        | DELETE     | `/books/:id`           | Admin / bibliotecario; bloquea si hay historial |
| Usuarios      | GET        | `/users`               | Admin / bibliotecario                           |
| Usuarios      | POST       | `/users`               | Admin / bibliotecario                           |
| Usuarios      | PUT        | `/users/:id`           | Admin / bibliotecario                           |
| Usuarios      | DELETE     | `/users/:id`           | Admin / bibliotecario; desactivación lógica     |
| Préstamos     | GET / POST | `/loans`               | Autenticado                                     |
| Devoluciones  | PUT        | `/loans/:id/return`    | Propietario o personal                          |
| Reservas      | GET / POST | `/reservations`        | Autenticado                                     |
| Reservas      | DELETE     | `/reservations/:id`    | Propietario o personal                          |
| Panel         | GET        | `/dashboard`           | Admin / bibliotecario                           |

La eliminación de usuarios es lógica (estado `inactive`) para preservar préstamos y reservas históricos. La eliminación de libros se rechaza cuando existe historial relacionado, protegiendo la integridad referencial.

## 7. Estructura del proyecto

```text
Bookify/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── seedBooks.js
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── books.controller.js
│   │   │   ├── loans.controller.js
│   │   │   └── users.controller.js
│   │   ├── middlewares/
│   │   │   ├── auth.js
│   │   │   ├── errorHandler.js
│   │   │   └── validator.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── books.routes.js
│   │   │   ├── loans.routes.js
│   │   │   └── users.routes.js
│   │   ├── utils/
│   │   │   ├── fileSyncLogger.js
│   │   │   └── reportWorker.js
│   │   └── app.js
│   ├── tests/
│   │   └── api.test.js
│   ├── .env.example
│   ├── package-lock.json
│   └── package.json
├── docs/
│   ├── diagrama-er.png
│   ├── informe-tecnico.md
│   └── schema.sql
├── evidencias/
├── frontend/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   └── app.js
│   └── index.html
├── .gitignore
└── README.md
```

## 8. Notas técnicas importantes

- Persistencia: SQLite integrado en Node.js mediante `node:sqlite` (`DatabaseSync`), con carga idempotente de 50 libros en `seedBooks.js`; no requiere instalar un servidor de base de datos externo.
- Interfaz: catálogo responsivo con búsqueda en vivo (`Ctrl + K`), filtros por categoría y disponibilidad, modal de detalle de libro en dos columnas, modo claro/oscuro y portadas por ISBN con respaldo visual automático en SVG.
- La capa de acceso presenta métodos `async` para integrarse con controladores `async/await`, pero las consultas SQLite se ejecutan sincrónicamente en el hilo principal.
- `Promise.all` coordina la obtención de conjuntos de datos para métricas; el cálculo de agregados se delega a un `Worker Thread` (`reportWorker.js`). SQLite usa `DatabaseSync`, por lo que las consultas individuales siguen siendo síncronas y pueden bloquear brevemente el Event Loop; el Worker desacopla el cálculo de métricas, no convierte el motor SQLite en asíncrono.
- `inicializarAuditoriaSync()` muestra una operación síncrona de archivo y `registrarEventoAsync()` utiliza `fs.promises` para escritura asíncrona.
- Las operaciones de préstamo, devolución y reserva usan `BEGIN IMMEDIATE` mediante `db.transaction()`: el bloque transaccional es síncrono, valida stock/propiedad/duplicidad y confirma o revierte todas las escrituras como una unidad. Esto evita que dos peticiones del mismo proceso intercalen pasos dentro de una transacción.
- Los endpoints usan consultas parametrizadas, validación, autenticación y autorización por rol.
- No publiques la base de datos de producción, el archivo `.env` ni el secreto JWT.

## 9. Verificación de concurrencia y límites conocidos

La prueba 7.5 dispara dos solicitudes simultáneas para un libro con un solo ejemplar. El resultado esperado es una solicitud `201` y otra `409`, y el inventario queda en cero, nunca negativo. La prueba confirma la protección del flujo de préstamo en la instancia de aplicación probada. Para despliegues con varias instancias, se debe mantener SQLite en un almacenamiento local compatible o migrar a un motor cliente-servidor y ejecutar pruebas de carga multi-proceso.

La cobertura reportada por Node Test Runner corresponde a las 16 pruebas de integración ejecutadas, no demuestra por sí sola ausencia total de defectos. Las ramas menos cubiertas están principalmente en validaciones negativas, permisos y errores de controladores; conviene ampliar esas pruebas antes de producción.

## 10. Documentación y exposición

Consulta `docs/informe_tecnico_bookify.md`, `docs/MATRIZ_RUBRICA_IDAT.md`, `docs/schema.sql`, `docs/diagrama-er.png`, la carpeta `evidencias/` y el informe técnico en Word (`Informe_Tecnico_Bookify_Sobresaliente.docx`).

## 11. Despliegue público en Render

El repositorio incluye `render.yaml` y un `package.json` en la raíz para desplegar el frontend y la API como un único servicio. Express sirve ambos bajo el mismo dominio, por lo que el navegador consume `/api` sin configurar una URL externa.

1. Sube el contenido de esta carpeta a un repositorio **privado** de GitHub. No subas archivos `.env`, bases SQLite locales, tokens ni credenciales.
2. En Render, selecciona **New → Blueprint** y conecta el repositorio. Render leerá `render.yaml`.
3. Cuando Render solicite las variables secretas, define `BOOTSTRAP_ADMIN_EMAIL` con el correo del administrador inicial y `BOOTSTRAP_ADMIN_PASSWORD` con una contraseña única de al menos 12 caracteres. `JWT_SECRET` se genera automáticamente.
4. Confirma la creación del servicio y espera a que termine el despliegue. La aplicación tendrá una URL pública `https://...onrender.com`.
5. Abre `https://TU-DOMINIO/api/health`; debe responder con `status: ok`. Después abre el dominio raíz para usar Bookify.

**Persistencia:** el Blueprint monta un disco persistente en `/var/data` y guarda SQLite en `/var/data/bookify.sqlite`. El plan configurado es Starter porque SQLite requiere un disco persistente para conservar usuarios, libros, préstamos y reservas entre despliegues. No escales este servicio a varias instancias: SQLite está diseñado aquí para una única instancia. Para escalar horizontalmente, migra la persistencia a PostgreSQL.

**Cuenta inicial:** en producción no se crean las cuentas demo conocidas. El primer administrador se crea con las variables `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD`; el registro público sigue creando exclusivamente miembros. Una vez creado el administrador, puedes retirar esas dos variables del servicio sin eliminar la cuenta ya creada. Conserva `JWT_SECRET` y `DB_PATH`.

**Actualizaciones:** cada despliegue nuevo debe mantener montado el mismo disco persistente. Antes de cambios importantes, realiza una copia de seguridad de `/var/data/bookify.sqlite`. No incluyas `database.sqlite`, `database.sqlite-wal` ni `database.sqlite-shm` de tu entorno local en GitHub.

**Ejecución desde la raíz:** ahora puedes instalar con `npm run build`, iniciar con `npm start` y ejecutar las pruebas con `npm run verify`, todo desde la carpeta principal de Bookify.
