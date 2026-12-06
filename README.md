# Sistema Escolar — integración final

Autor del proyecto: Sandro Farid Díaz Rodríguez, BUAP FCC.

## Cambios incorporados
- Cuatro gráficas como en el ejemplo del profesor: pastel por rol, dona por área,
  ocho materias más impartidas e histograma de edades. Usan registros activos reales.
- Las áreas numéricas se convierten a los nombres de tu catálogo. Las materias se
  cuentan por maestro sin duplicados dentro de su lista. El histograma usa la edad
  almacenada, igual que el ejemplo de clase.
- Estadísticas restringidas a administrador y maestro tanto en API como en rutas/menú.
- Verificación del token antes de la primera navegación, restaurando nombre y rol
  desde el backend. Un error de red no elimina las cookies; un 401/403 sí.
- Guard específico de edición y comprobación de propietario en el servidor.
- Menú móvil conservado y opción Gráficas agregada.
- CRUD propio conservado: PUT para editar, DELETE para baja lógica de administrador
  (is_active=false) y baja física de maestro/alumno. No se cambian tablas ni migraciones.
- Rutas adicionales del profesor disponibles como compatibilidad.
- Angular 20.3.34 conservado; gráficas cargadas de forma diferida.
- Frontend preparado como SPA estática en Vercel y backend para Render + PostgreSQL.

## Qué sigue pendiente para la entrega del profesor
Estos ZIP son código fuente preparado; NO representan una aplicación ya publicada.
Falta crear/conectar dos repositorios públicos, configurar los servicios y variables,
crear cuentas de prueba, validar MySQL en tu laptop y PostgreSQL/HTTPS en producción,
probar desde otro dispositivo y grabar el video de 8–12 minutos. No se incluye una
base de datos personal, tokens ni contraseñas reales.

## Para explicar tu código
El navegador usa un servicio Angular -> HttpClient -> interceptor Bearer -> vista DRF.
La vista valida el rol, agrega datos mediante ORM y devuelve JSON; Chart.js dibuja
las cuatro gráficas mediante ng2-charts. Las interfaces TS describen ese JSON.
Los guards facilitan la navegación; el permiso real siempre se comprueba en Django.
Los formularios convierten la respuesta anidada user a los campos del formulario.
Un PUT valida y guarda cuenta/perfil dentro de una transacción. La baja de un admin
conserva sus registros y revoca su token; las otras bajas borran User con CASCADE.

## Fuentes técnicas
- https://valor-software.com/ng2-charts/
- https://angular.dev/tools/cli/deployment
- https://render.com/docs/deploy-django
- https://neon.com/docs/guides/django

## Ejecutar frontend local (Windows PowerShell)
Requiere Node 24.x y el backend iniciado. Desde esta carpeta:
```powershell
npm.cmd ci
npm.cmd start
```
Abre http://localhost:4200. El entorno de desarrollo utiliza http://127.0.0.1:8000.
No se incluye node_modules; npm ci utiliza el lockfile entregado.
No necesitas instalar Angular CLI globalmente.

## Compilar y probar
```powershell
npm.cmd run build
npm.cmd audit --omit=dev
npm.cmd run test:ci
```
La prueba de navegador usa Google Chrome instalado; en Windows, si no se detecta,
define CHROME_BIN apuntando a chrome.exe. En Linux puede usarse Chromium.
Los 16 avisos restantes de npm son de dependencias de desarrollo (CLI/Karma/tar).
No se corrigieron mediante --force ni se forzaron versiones transitivas incompatibles.
No equivalen a una auditoría integral de seguridad. No expongas ng serve a Internet.

## Publicar en Vercel
1. Sube el contenido de esta carpeta a tu repositorio frontend (la raíz tiene package.json).
2. Importa el repositorio en Vercel. Node 24.x.
3. Configura API_URL=https://TU-BACKEND.onrender.com (sin / final y sin /api adicional).
4. Build: npm run build. Output: dist/sistema-escolar-frontend/browser.
5. vercel.json incluye el fallback para recargar rutas /home, /alumnos, /graficas, etc.
6. Después de cambiar API_URL vuelve a desplegar.

El script scripts/configurar-api.mjs escribe public/config.json con la URL pública
antes de compilar. No escribe claves privadas. Si no configuras API_URL, se conserva
/api-backend como ruta relativa que necesitaría un proxy propio: NO es un backend
real ni un despliegue configurado. En Vercel debes definir API_URL.
La producción usa environment.prod.ts mediante fileReplacements y no llama a localhost.
Se quitó SSR, que no se requiere para el dashboard autenticado ni para los canvas.
Las cookies son del frontend, con path=/, SameSite=Lax y Secure al acceder por HTTPS.

## Prueba manual de aceptación
- Login de los tres roles; rechazar claves incorrectas y tokens revocados al recargar.
- Admin ve las tres listas y las gráficas; maestro ve maestros/alumnos y gráficas;
  alumno no ve ni puede abrir gráficas o administradores.
- Registrar y editar usuarios de prueba; comprobar recarga y persistencia.
- Desactivar administrador de prueba; borrar maestro y alumno de prueba.
- En gráficas, comprobar valores contra /estadisticas/ y pulsar Actualizar datos.
- Probar tema oscuro y menú móvil. Con backend caído, probar mensaje/reintento.
- En producción, apagar servidores locales y repetir desde otra red/dispositivo.
