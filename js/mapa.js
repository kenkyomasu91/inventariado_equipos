// Utilidades de mapa (Leaflet + OpenStreetMap) y geocodificación (Nominatim).

export const REGIONES = [
  "Arica y Parinacota", "Tarapacá", "Antofagasta", "Atacama", "Coquimbo", "Valparaíso",
  "Metropolitana de Santiago", "Libertador Gral. Bernardo O'Higgins", "Maule", "Ñuble",
  "Biobío", "La Araucanía", "Los Ríos", "Los Lagos", "Aysén", "Magallanes",
];

const NOMINATIM = "https://nominatim.openstreetmap.org";

const normalizar = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Convierte "Región de Antofagasta" → "Antofagasta" (o null si no coincide).
export function elegirRegion(nombre) {
  const n = normalizar(nombre).replace(/^region (de la |de los |de |del )?/, "");
  if (!n) return null;
  return REGIONES.find(r => {
    const x = normalizar(r);
    return x === n || x.includes(n) || n.includes(x.split(" ")[0]);
  }) || null;
}

// Crea un mapa oscuro centrado en el norte de Chile. Devuelve null si Leaflet no cargó.
export function crearMapaOscuro(idContenedor, centro = [-23.65, -70.4], zoom = 5) {
  if (typeof L === "undefined") {
    document.getElementById(idContenedor).innerHTML =
      '<p class="aviso mal" style="margin:12px">No se pudo cargar el mapa. Revisa tu conexión a internet.</p>';
    return null;
  }
  const mapa = L.map(idContenedor).setView(centro, zoom);
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    maxZoom: 19, subdomains: "abcd",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(mapa);
  return mapa;
}

export const iconoNeon = (color = "") =>
  L.divIcon({ className: "", html: `<div class="pin-neon ${color}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });

export async function buscarDireccion(texto) {
  const r = await fetch(`${NOMINATIM}/search?format=jsonv2&accept-language=es&countrycodes=cl&limit=1&q=${encodeURIComponent(texto)}`);
  const [res] = await r.json();
  return res ? { lat: Number(res.lat), lng: Number(res.lon) } : null;
}

// Devuelve { direccion, comuna, region } para un punto, o null si falla.
export async function direccionDePunto(lat, lng) {
  try {
    const r = await fetch(`${NOMINATIM}/reverse?format=jsonv2&accept-language=es&lat=${lat}&lon=${lng}`);
    if (!r.ok) return null;
    const a = (await r.json()).address || {};
    return {
      direccion: [a.road, a.house_number].filter(Boolean).join(" "),
      comuna: a.city || a.town || a.village || a.municipality || a.county || "",
      region: a.state || "",
    };
  } catch {
    return null;
  }
}
