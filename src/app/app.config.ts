import { authInterceptor } from './interceptors/auth.interceptor';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { getSpanishPaginatorIntl } from './shared/spanish-paginator-intl';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './services/auth-service';
//Dependencia para el HTTP Client, que nos permite hacer peticiones HTTP a un servidor
import { HttpClient, provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
//Agregamos el masking para los inputs de los formularios
import { provideNgxMask } from 'ngx-mask';
// Adaptador nativo de fechas para Angular Material Datepicker
import { provideNativeDateAdapter } from '@angular/material/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideAppInitializer(() => firstValueFrom(inject(AuthService).verificarSesionInicial())),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    // Esta es la nueva forma de injectar el mask para que no le de errores
    // al momento de crear los formularios
    provideNgxMask(),
    provideNativeDateAdapter(),
    { provide: MatPaginatorIntl, useValue: getSpanishPaginatorIntl() },
  ],
};
