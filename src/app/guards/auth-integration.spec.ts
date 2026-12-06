import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot } from '@angular/router';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../services/auth-service';
import { authGuard } from './auth.guard';
import { publicGuard } from './public.guard';
import { publicRegisterMatch } from './registrer-users.guard';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { environment } from '../../environments/environment';

describe('Sesión, permisos y peticiones de la API', () => {
  let auth: jasmine.SpyObj<AuthService>;
  let http: HttpClient;
  let requests: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.resetTestingModule();
    auth = jasmine.createSpyObj('AuthService', ['getSessionToken', 'getUserRole', 'destroyUser']);
    auth.getSessionToken.and.returnValue('token-prueba');
    auth.getUserRole.and.returnValue('maestro');
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(), { provide: AuthService, useValue: auth }],
    });
    http = TestBed.inject(HttpClient);
    requests = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => requests.verify());

  function acceso(roles?: string[]) {
    return TestBed.runInInjectionContext(() => authGuard(
      { data: { expectedRoles: roles } } as unknown as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot));
  }

  it('envía al login cuando no hay sesión', () => {
    auth.getSessionToken.and.returnValue('');
    expect(String(acceso())).toBe('/login');
  });

  it('permite al maestro consultar maestros y le impide entrar a administradores', () => {
    expect(acceso(['administrador', 'maestro'])).toBeTrue();
    expect(String(acceso(['administrador']))).toBe('/home');
  });

  it('selecciona el registro público sólo cuando no hay sesión', () => {
    const match = () => TestBed.runInInjectionContext(() => publicRegisterMatch({}, []));
    expect(match()).toBeFalse();
    auth.getSessionToken.and.returnValue('');
    expect(match()).toBeTrue();
  });

  it('redirige del login al inicio si ya hay sesión', () => {
    const result = TestBed.runInInjectionContext(() => publicGuard(
      {} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
    expect(String(result)).toBe('/home');
  });

  it('envía el token a los listados, conservando el cuerpo de los registros', () => {
    http.get(`${environment.url_api}/lista-maestros/`).subscribe();
    const list = requests.expectOne(`${environment.url_api}/lista-maestros/`);
    expect(list.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    list.flush([]);
    const datos = { matricula: '202600001', first_name: 'Prueba' };
    http.post(`${environment.url_api}/api/alumnos/`, datos).subscribe();
    const registro = requests.expectOne(`${environment.url_api}/api/alumnos/`);
    expect(registro.request.body).toEqual(datos);
    registro.flush({ id: 1 });
  });

  it('omite el token al iniciar sesión y al consultar otro servidor', () => {
    for (const url of [`${environment.url_api}/login/`, 'https://otro.example/datos']) {
      http.get(url).subscribe();
      const req = requests.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBeFalse();
      req.flush({});
    }
  });

  it('borra la sesión si la API rechaza el token', () => {
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    http.get(`${environment.url_api}/lista-maestros/`).subscribe({ error: () => {} });
    requests.expectOne(`${environment.url_api}/lista-maestros/`).flush(
      { detail: 'Token inválido' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.destroyUser).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
