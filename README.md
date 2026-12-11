# MIS//COSAS

¿Quieres tener registradas tus cosas, equipos y dispositivos? ¿Saber qué tienes, dónde está o a quién se lo pasaste alguna vez?
**MIS//COSAS** es una web para registrar todo lo que tienes, marcar dónde está y anotar a quién se lo prestaste.

Funciona en **GitHub Pages**, sin base de datos SQL. Los datos de cada persona viven en **su propio archivo Excel** dentro de Supabase Storage.

## Páginas

| Página | Qué hace |
|---|---|
| `index.html` | Bienvenida, con el botón **Ingresar** (suscriptores) y el botón **Probar como invitado** |
| `login.html` | Inicio de sesión de usuarios registrados |
| `panel.html` | Inicio después de entrar: accesos a Registrar y Mis cosas, y los permisos del usuario |
| `registrar.html` | Formulario para registrar una cosa |
| `mis-cosas.html` | Resumen, buscador, filtro por estado, mapa con todos los puntos y la lista de cosas |

## Qué se registra de cada cosa

- **Qué es**: nombre, categoría, marca, modelo y N° de serie (opcional, pero no se puede repetir).
- **Estado**: *Lo tengo, Prestado, Regalado, Vendido, En reparación o Perdido*. Si no la tienes tú, se pide **a quién se la pasaste**, su contacto, la fecha de entrega y, si corresponde, la devolución esperada. En la lista, las devoluciones atrasadas se marcan en rojo.
- **Dónde está**: un lugar en texto libre (obligatorio, por ejemplo "bodega, caja azul") y un punto opcional en el mapa de OpenStreetMap. Al marcar el punto se completan la dirección, la comuna y la región.
- **Partes y accesorios** con su serial, una **observación** y **fotos**. Las fotos por ahora solo se previsualizan y en el Excel queda el nombre de cada archivo.

## Dónde se guardan los datos

Bucket privado `inventario` en Supabase:

- Usuario registrado: `cosas/<usuario>.xlsx`
- Invitado: `invitados/<id>.xlsx`. El id se genera la primera vez y se recuerda en el navegador.

Cada libro tiene dos hojas:
- `cosas`: id, fecha_registro, registrado_por, nombre, categoria, marca, modelo, serial, estado, prestado_a, contacto, fecha_entrega, fecha_devolucion, lugar, region, comuna, direccion, latitud, longitud, observacion, fotos
- `partes`: cosa_id, nombre, serial, cantidad

## Usuarios y roles

Los usuarios registrados están en `data/usuarios.xlsx` (columnas `usuario | nombre | rol | salt | hash | activo`). Las contraseñas se guardan como PBKDF2-SHA256.

| Rol | Ver | Registrar | Modificar | Eliminar | Usuarios |
|---|:-:|:-:|:-:|:-:|:-:|
| administrador | ✔ | ✔ | ✔ | ✔ | ✔ |
| creador | ✔ | ✔ | ✔ | | |
| editor | ✔ | | ✔ | | |
| lector | ✔ | | | | |
| ingresador | ✔ | ✔ | | | |
| invitado | ✔ | ✔ | ✔ | | |

Los permisos se definen en `ROLES`, dentro de `js/auth.js`. Para crear un usuario o cambiar una contraseña:

```bash
pip install openpyxl
python tools/crear_usuario.py jperez "Juan Pérez" creador          # genera la contraseña
python tools/crear_usuario.py admin "Administrador" administrador MiClaveNueva
```

## Supabase

Repo vinculado con el proyecto **inventariado_equipos** (`https://nflvposmmgybwffqpkee.supabase.co`). La carpeta `supabase/` tiene la configuración y las migraciones del bucket y sus políticas. La URL y la anon key están en `js/config.js`.

## Ejecutar en local

```bash
python -m http.server 8000
# abrir http://localhost:8000
```

## Publicar en GitHub Pages

En el repo, ve a Settings → Pages → *Deploy from a branch* → `main` / `(root)`.

## Nota de seguridad

La verificación de usuarios se hace en el navegador y la anon key de Supabase es pública. Las políticas del bucket solo permiten leer y escribir archivos `.xlsx` dentro de `cosas/` e `invitados/`, pero quien conozca el nombre de un archivo podría leerlo. Para uso real, conviene migrar a Supabase Auth con políticas por usuario.
