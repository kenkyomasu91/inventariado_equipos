import { exigirSesion, cerrarSesion, puede } from "./auth.js";

const REGIONES = [
  "Arica y Parinacota", "Tarapacá", "Antofagasta", "Atacama", "Coquimbo", "Valparaíso",
  "Metropolitana de Santiago", "Libertador Gral. Bernardo O'Higgins", "Maule", "Ñuble",
  "Biobío", "La Araucanía", "Los Ríos", "Los Lagos", "Aysén", "Magallanes",
];

const sesion = exigirSesion();
document.getElementById("salir").onclick = cerrarSesion;

if (sesion) {
  document.getElementById("quien").textContent = sesion.usuario;
  if (puede("agregar", sesion)) {
    document.getElementById("form-equipo").hidden = false;
  } else {
    document.getElementById("sin-permiso").hidden = false;
    document.getElementById("aviso-demo").hidden = true;
  }
}

const form = document.getElementById("form-equipo");
const mensaje = document.getElementById("mensaje");

// Regiones
const selRegion = document.getElementById("region");
selRegion.innerHTML = '<option value="">Selecciona…</option>' +
  REGIONES.map(r => `<option>${r}</option>`).join("");

// Componentes dinámicos
const tbody = document.getElementById("componentes");
function agregarComponente() {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input name="comp_nombre" placeholder="Ej. Cargador" aria-label="Componente"></td>
    <td><input name="comp_serial" class="mono" aria-label="Serial del componente"></td>
    <td><input name="comp_cant" type="number" min="1" value="1" class="cant" aria-label="Cantidad"></td>
    <td><button type="button" class="quitar" title="Quitar componente" aria-label="Quitar componente">✕</button></td>`;
  tr.querySelector(".quitar").onclick = () => tr.remove();
  tbody.appendChild(tr);
}
document.getElementById("agregar-comp").onclick = agregarComponente;
agregarComponente();

// Contador de observación
const obs = form.observacion;
const contador = document.getElementById("contador");
obs.addEventListener("input", () => (contador.textContent = obs.value.length));

// Fotos: solo previsualización local
const inputFotos = document.getElementById("fotos");
const previas = document.getElementById("previas");
let urls = [];
function limpiarPrevias() {
  urls.forEach(URL.revokeObjectURL);
  urls = [];
  previas.innerHTML = "";
}
inputFotos.addEventListener("change", () => {
  limpiarPrevias();
  for (const f of inputFotos.files) {
    const url = URL.createObjectURL(f);
    urls.push(url);
    const fig = document.createElement("figure");
    fig.innerHTML = `<img src="${url}" alt=""><figcaption></figcaption>`;
    fig.querySelector("figcaption").textContent = f.name;
    previas.appendChild(fig);
  }
});

// Reunir datos del formulario (estructura que luego irá al Excel)
function leerFormulario() {
  const d = Object.fromEntries(new FormData(form).entries());
  const componentes = [...tbody.querySelectorAll("tr")].map(tr => ({
    nombre: tr.querySelector('[name="comp_nombre"]').value.trim(),
    serial: tr.querySelector('[name="comp_serial"]').value.trim(),
    cantidad: Number(tr.querySelector('[name="comp_cant"]').value) || 1,
  })).filter(c => c.nombre || c.serial);
  for (const k of Object.keys(d)) if (k.startsWith("comp_")) delete d[k];
  return {
    ...d,
    componentes,
    fotos: [...inputFotos.files].map(f => f.name),
    registrado_por: sesion?.usuario,
  };
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  mensaje.className = "mensaje";
  if (!form.checkValidity()) {
    form.classList.add("validado");
    mensaje.classList.add("mal");
    mensaje.textContent = "Completa los campos obligatorios (*).";
    form.querySelector(":invalid")?.focus();
    return;
  }
  console.log("Datos del equipo (no guardados):", leerFormulario());
  mensaje.classList.add("info");
  mensaje.textContent = "Formulario válido. El guardado aún no está habilitado: no se guardó nada.";
});

form.addEventListener("reset", () => {
  setTimeout(() => {
    tbody.innerHTML = "";
    agregarComponente();
    limpiarPrevias();
    contador.textContent = "0";
    form.classList.remove("validado");
    mensaje.textContent = "";
  });
});
