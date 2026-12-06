import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { environment } from './environments/environment';

async function iniciar(): Promise<void> {
  if (environment.production) {
    const response = await fetch('/config.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('No se pudo leer la configuración de la API.');
    const config: { apiUrl?: string } = await response.json();
    if (config.apiUrl) {
      const url = new URL(config.apiUrl);
      if (url.protocol !== 'https:') throw new Error('La API de producción requiere HTTPS.');
      environment.url_api = config.apiUrl.replace(/\/$/, '');
    }
  }
  await bootstrapApplication(App, appConfig);
}
iniciar().catch(error => {
  console.error(error);
  document.body.textContent = 'No se pudo iniciar la aplicación. Revisa la configuración de la API.';
});
