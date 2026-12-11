// Configuración pública del proyecto Supabase "inventariado_equipos".
// La anon key es pública por diseño. Los permisos se controlan con las
// políticas del bucket (ver supabase/migrations). Nunca pongas aquí la service_role key.
export const SUPABASE_URL = "https://nflvposmmgybwffqpkee.supabase.co";
export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5mbHZwb3NtbWd5YndmZnFwa2VlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NDM3ODEsImV4cCI6MjExMjUxOTc4MX0.CkZfqPJVvfR6bUHrrqs9YWMc0CR8UVQIdEqk0HIsPfk";

export const BUCKET = "inventario";
export const ARCHIVO_EQUIPOS = "equipos.xlsx";
