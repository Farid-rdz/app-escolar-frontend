import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { EstadisticasApi } from '../interfaces/graficas.interfaces';

@Injectable({
  providedIn: 'root',
})
export class GraficasService {
  private readonly http = inject(HttpClient);

  public obtenerEstadisticas(): Observable<EstadisticasApi> {
    return this.http.get<EstadisticasApi>(
      `${environment.url_api}/estadisticas/`
    );
  }
}