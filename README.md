# Inventario de Equipos

Web estática para inventariar equipos que se instalan en distintos lugares.
Funciona en **GitHub Pages**, sin base de datos SQL: los datos viven en archivos **Excel** dentro de `data/`.

## Etapas

1. Acceso de usuarios (listo)
2. Registro de equipos en `equipos.html`, con mapa y guardado en Excel (Supabase Storage)
3. Rediseño visual con estilo cyberpunk

## Acceso de usuarios

- `index.html`: inicio de sesión.
- `panel.html`: página protegida que muestra el rol y los permisos del usuario.
- `js/auth.js`: lee `data/usuarios.xlsx` (con SheetJS), verifica la contraseña y maneja la sesión y los permisos.
- `data/usuarios.xlsx`: hoja `usuarios` con las columnas `usuario | nombre | rol | salt | hash | activo`.
- `tools/crear_usuario.py`: crea un usuario o le cambia la contraseña.

### Registro de equipos (`equipos.html`)

- **Equipo**: tipo, marca, modelo, N° de serie (no se puede repetir), código interno y estado.
- **Componentes**: nombre, serial y cantidad de cada uno.
- **Ubicación**: mapa de OpenStreetMap (Leaflet). Se puede buscar la dirección, hacer clic en el mapa o usar "Mi ubicación". Al marcar un punto se completan automáticamente la dirección, la comuna y la región (geocodificación de Nominatim).
- **Observación** y **fotos**. Las fotos por ahora solo se previsualizan; en el Excel queda el nombre del archivo.

Al guardar, el registro se agrega a `equipos.xlsx` en el bucket privado `inventario` de Supabase Storage. El libro tiene dos hojas:
- `equipos`: id, fecha_registro, registrado_por, tipo, marca, modelo, serial, codigo, estado, cliente, region, comuna, direccion, ubicacion, latitud, longitud, observacion, fotos
- `componentes`: equipo_id, nombre, serial, cantidad

Solo pueden entrar los roles con permiso **agregar**.

### Roles

| Rol           | Ver | Agregar | Modificar | Eliminar | Usuarios |
|---------------|:---:|:-------:|:---------:|:--------:|:--------:|
| administrador |  ✔  |    ✔    |     ✔     |    ✔     |    ✔     |
| creador       |  ✔  |    ✔    |     ✔     |          |          |
| editor        |  ✔  |         |     ✔     |          |          |
| lector        |  ✔  |         |           |          |          |
| ingresador    |  ✔  |    ✔    |           |          |          |

El rol **ingresador** solo agrega datos y no puede modificarlos. Los permisos se cambian en `ROLES`, dentro de `js/auth.js`.

### Gestión de usuarios

```bash
pip install openpyxl
python tools/crear_usuario.py jperez "Juan Pérez" editor          # genera la contraseña
python tools/crear_usuario.py admin "Administrador" administrador MiClaveNueva
```

Para desactivar a un usuario, cambia `activo` a `NO` en el Excel.

## Supabase

Este repo está vinculado con el proyecto de Supabase **inventariado_equipos** (`https://nflvposmmgybwffqpkee.supabase.co`) mediante la integración de GitHub. La carpeta `supabase/` contiene la configuración y la migración que crea el bucket `inventario` con sus políticas. La URL y la anon key están en `js/config.js`.

## Ejecutar en local

Hay que servir la carpeta desde un servidor, porque abrir el archivo con doble clic no funciona por `fetch`:

```bash
python -m http.server 8000
# abrir http://localhost:8000
```

## Publicar en GitHub Pages

En el repo, ve a Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.

## Nota de seguridad

En un sitio estático, la verificación se hace en el navegador. Las contraseñas no están en texto plano (se guardan con PBKDF2-SHA256 y 100.000 iteraciones), pero cualquiera con acceso al repo puede descargar los Excel de `data/`. Por eso conviene usar contraseñas largas y mantener el repo **privado** si los datos son sensibles.
