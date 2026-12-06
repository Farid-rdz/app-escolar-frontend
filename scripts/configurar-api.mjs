import { writeFileSync } from 'node:fs';
const value = process.env.API_URL?.trim() || '';
if (value) {
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error('API_URL de producción debe usar HTTPS.');
  if (url.username || url.password || url.search || url.hash) throw new Error('API_URL debe ser una URL base sin credenciales, parámetros ni fragmentos.');
}
// Configuración pública: jamás colocar contraseñas o tokens aquí.
writeFileSync(new URL('../public/config.json', import.meta.url), JSON.stringify({ apiUrl: value.replace(/\/$/, '') }) + '\n');
