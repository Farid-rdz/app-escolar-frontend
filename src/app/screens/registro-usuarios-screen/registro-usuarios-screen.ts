import {
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';

import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Observable,
  of,
  switchMap,
  map,
  catchError,
} from 'rxjs';

import { SHARED_IMPORTS } from '../../shared/shared.imports';

import { AuthService } from '../../services/auth-service';
import { AdministradoresService } from '../../services/administradores-service';
import { AlumnosService } from '../../services/alumnos-service';
import { MaestrosService } from '../../services/maestros-service';
import { NotificationService } from '../../services/tools/notification-service';

import {
  AdministradorApi,
  AlumnoApi,
  MaestroApi,
} from '../../interfaces/usuarios.interfaces';

import { RegistroAdmin } from '../../partials/registro-admin/registro-admin';
import { RegistroAlumnos } from '../../partials/registro-alumnos/registro-alumnos';
import { RegistroMaestros } from '../../partials/registro-maestros/registro-maestros';

type RolUsuario = 'administrador' | 'maestro' | 'alumno';

type PerfilUsuario =
  | AdministradorApi
  | MaestroApi
  | AlumnoApi;

@Component({
  selector: 'app-registro-usuarios-screen',
  imports: [
    ...SHARED_IMPORTS,
    RegistroAdmin,
    RegistroAlumnos,
    RegistroMaestros,
  ],
  templateUrl: './registro-usuarios-screen.html',
  styleUrl: './registro-usuarios-screen.scss',
})
export class RegistroUsuariosScreen implements OnInit {
  public authService = inject(AuthService);

  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  private administradoresService = inject(AdministradoresService);
  private alumnosService = inject(AlumnosService);
  private maestrosService = inject(MaestrosService);
  private notificationService = inject(NotificationService);

  public editar: boolean = false;
  public cargando: boolean = false;

  // Datos planos que reciben los formularios existentes.
  public user: any = {};

  public isAdmin: boolean = false;
  public isAlumno: boolean = false;
  public isMaestro: boolean = false;

  public tipo_user: string = '';
  public tipo: string = 'registro-usuarios';
  public rol: string = '';

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        switchMap(params => {
          // Ocultar el formulario anterior mientras se carga otro.
          this.limpiarFormulario();

          const rol = params.get('rol');
          const idTexto = params.get('id');

          // Sin parámetros: registro de un usuario nuevo.
          if (rol === null && idTexto === null) {
            return of(null);
          }

          this.editar = true;

          const id = Number(idTexto);

          if (
            !this.esRolValido(rol) ||
            !idTexto ||
            !/^\d+$/.test(idTexto) ||
            !Number.isSafeInteger(id) ||
            id <= 0
          ) {
            this.notificationService.error(
              'La dirección de edición no es válida.'
            );

            void this.router.navigate(['/home']);
            return of(null);
          }

          const rolSesion = this.authService.getUserRole();

          // Un administrador puede gestionar cualquier rol.
          // Los demás sólo pueden acceder a su mismo tipo de perfil.
          if (
            rolSesion !== 'administrador' &&
            rolSesion !== rol
          ) {
            this.notificationService.error(
              'No tienes permisos para editar este tipo de usuario.'
            );

            void this.router.navigate(['/home']);
            return of(null);
          }

          this.cargando = true;

          return this.obtenerPerfil(rol, id).pipe(
            map(perfil => ({
              perfil,
              rol,
            })),
            catchError(error => {
              this.cargando = false;

              let mensaje =
                'No se pudieron obtener los datos del usuario.';

              if (error.status === 403) {
                mensaje =
                  'No tienes permisos para editar este usuario.';
              } else if (error.status === 404) {
                mensaje =
                  'El usuario no existe o está desactivado.';
              } else if (error.status === 0) {
                mensaje =
                  'No hay conexión con el backend.';
              }

              this.notificationService.error(mensaje);

              void this.router.navigate(['/home']);

              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(resultado => {
        if (!resultado) {
          return;
        }

        const { perfil, rol } = resultado;

        const esAdmin =
          this.authService.getUserRole() === 'administrador';

        const esPropietario =
          perfil.user.id === Number(this.authService.getUserId());

        if (!esAdmin && !esPropietario) {
          this.cargando = false;

          this.notificationService.error(
            'Sólo puedes editar tu propio perfil.'
          );

          void this.router.navigate(['/home']);
          return;
        }

        // La API devuelve la cuenta dentro de "user".
        // Los formularios actuales esperan estos datos planos.
        this.user = {
          ...perfil,

          // ID del perfil que se enviará en la URL del PUT.
          id: perfil.id,

          // ID de la cuenta asociada.
          user_id: perfil.user.id,

          first_name: perfil.user.first_name,
          last_name: perfil.user.last_name,
          email: perfil.user.email,

          rol,
          tipo_usuario: rol,

          // No se recuperan ni se rellenan contraseñas.
          password: '',
          confirmar_password: '',
        };

        if (rol === 'maestro') {
          const maestro = perfil as MaestroApi;

          // Compatibilidad con el formulario propio de maestros.
          this.user.materias_json = [
            ...(maestro.materias_array ?? []),
          ];
        }

        this.cargando = false;

        // Activar el formulario sólo después de tener los datos.
        this.seleccionarRol(rol);
      });
  }

  private obtenerPerfil(
    rol: RolUsuario,
    id: number
  ): Observable<PerfilUsuario> {
    switch (rol) {
      case 'administrador':
        return this.administradoresService
          .obtenerAdministrador(id);

      case 'maestro':
        return this.maestrosService
          .obtenerMaestro(id);

      case 'alumno':
        return this.alumnosService
          .obtenerAlumno(id);
    }
  }

  private esRolValido(
    valor: string | null
  ): valor is RolUsuario {
    return (
      valor === 'administrador' ||
      valor === 'maestro' ||
      valor === 'alumno'
    );
  }

  private limpiarFormulario(): void {
    this.user = {};

    this.isAdmin = false;
    this.isAlumno = false;
    this.isMaestro = false;

    this.editar = false;
    this.cargando = false;

    this.tipo_user = '';
    this.rol = '';
  }

  private seleccionarRol(rol: RolUsuario): void {
    this.isAdmin = rol === 'administrador';
    this.isAlumno = rol === 'alumno';
    this.isMaestro = rol === 'maestro';

    this.tipo_user = rol;
    this.rol = rol;
    this.user.tipo_usuario = rol;
  }

  public goBack(): void {
    this.location.back();
  }

  public radioChange(event: { value: string }): void {
    // El tipo de usuario no se cambia durante una edición.
    if (this.editar) {
      return;
    }

    if (this.esRolValido(event.value)) {
      this.seleccionarRol(event.value);
    }
  }
}
