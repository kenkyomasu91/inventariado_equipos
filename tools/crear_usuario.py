"""Agrega o actualiza un usuario en data/usuarios.xlsx.

Uso:
    python tools/crear_usuario.py <usuario> "<nombre>" <rol> [contraseña]

Si no das contraseña, se genera una aleatoria y se muestra en pantalla.
Roles válidos: administrador, creador, editor, lector, ingresador
Requiere: pip install openpyxl
"""
import hashlib
import os
import secrets
import sys
from pathlib import Path

from openpyxl import Workbook, load_workbook

ITERACIONES = 100_000  # debe coincidir con js/auth.js
ROLES = {"administrador", "creador", "editor", "lector", "ingresador"}
COLUMNAS = ["usuario", "nombre", "rol", "salt", "hash", "activo"]
RUTA = Path(__file__).resolve().parent.parent / "data" / "usuarios.xlsx"


def hashear(password: str, salt_hex: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode(), bytes.fromhex(salt_hex), ITERACIONES
    ).hex()


def abrir_libro():
    if RUTA.exists():
        return load_workbook(RUTA)
    wb = Workbook()
    ws = wb.active
    ws.title = "usuarios"
    ws.append(COLUMNAS)
    return wb


def guardar_usuario(usuario, nombre, rol, password=None):
    if rol not in ROLES:
        raise SystemExit(f"Rol no válido: {rol}. Usa: {', '.join(sorted(ROLES))}")
    password = password or secrets.token_urlsafe(9)
    salt = os.urandom(16).hex()
    fila = [usuario, nombre, rol, salt, hashear(password, salt), "SI"]

    wb = abrir_libro()
    ws = wb["usuarios"]
    for row in ws.iter_rows(min_row=2):
        if str(row[0].value).lower() == usuario.lower():
            for celda, valor in zip(row, fila):
                celda.value = valor
            break
    else:
        ws.append(fila)
    RUTA.parent.mkdir(exist_ok=True)
    wb.save(RUTA)
    return password


if __name__ == "__main__":
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    u, n, r = sys.argv[1:4]
    p = sys.argv[4] if len(sys.argv) > 4 else None
    clave = guardar_usuario(u, n, r, p)
    print(f"Usuario '{u}' ({r}) guardado.")
    if not p:
        print(f"Contraseña generada: {clave}")
