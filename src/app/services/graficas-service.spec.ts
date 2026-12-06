import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { GraficasService } from './graficas-service';
import { environment } from '../../environments/environment';

describe('Estadísticas reales de la API', () => {
  it('consulta el endpoint y conserva las etiquetas y totales', () => {
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
    const datos = {usuarios_por_rol:{administradores:1,maestros:2,alumnos:3},maestros_por_area:[],materias_mas_impartidas:[],alumnos_por_edad:[]};
    TestBed.inject(GraficasService).obtenerEstadisticas().subscribe(r => expect(r).toEqual(datos));
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.url_api}/estadisticas/`).flush(datos);
    http.verify();
  });
});
