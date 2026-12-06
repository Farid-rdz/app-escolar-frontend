import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, convertToParamMap, provideRouter, RouterStateSnapshot } from '@angular/router';
import { editarUsuarioGuard } from './editar-usuario.guard';
import { AuthService } from '../services/auth-service';

describe('Guard de edición', () => {
  let auth: jasmine.SpyObj<AuthService>;
  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', ['getSessionToken', 'getUserRole']);
    auth.getSessionToken.and.returnValue('token');
    auth.getUserRole.and.returnValue('maestro');
    TestBed.configureTestingModule({ providers: [provideRouter([]), {provide: AuthService, useValue: auth}] });
  });
  function acceso(rol: string, id = '1') {
    return TestBed.runInInjectionContext(() => editarUsuarioGuard(
      { paramMap: convertToParamMap({rol, id}) } as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
  }
  it('exige sesión', () => { auth.getSessionToken.and.returnValue(''); expect(String(acceso('maestro'))).toBe('/login'); });
  it('admite al maestro en su tipo de perfil', () => expect(acceso('maestro')).toBeTrue());
  it('rechaza otro tipo de perfil y parámetros inválidos', () => {
    expect(String(acceso('administrador'))).toBe('/home');
    expect(String(acceso('maestro','-1'))).toBe('/home');
    expect(String(acceso('otro'))).toBe('/home');
  });
  it('permite al administrador gestionar los tres tipos', () => {
    auth.getUserRole.and.returnValue('administrador');
    for(const rol of ['administrador','maestro','alumno']) expect(acceso(rol)).toBeTrue();
  });
});
