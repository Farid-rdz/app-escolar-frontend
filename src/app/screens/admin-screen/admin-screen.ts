import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { PageHeader } from '../../partials/page-header/page-header';
import { AuthService } from '../../services/auth-service';
import { AdministradoresService } from '../../services/administradores-service';
import { NotificationService } from '../../services/tools/notification-service';
import { AdministradorApi } from '../../interfaces/usuarios.interfaces';

@Component({
  selector: 'app-admin-screen',
  imports: [...SHARED_IMPORTS, PageHeader],
  templateUrl: './admin-screen.html',
  styleUrl: './admin-screen.scss',
})
export class AdminScreen implements OnInit {
  private authService = inject(AuthService);
  private administradoresService = inject(AdministradoresService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);

  public name_user: string = '';
  public rol: string = '';
  public cargando: boolean = false;

  public administradores: AdministradorApi[] = [];

  // ID del administrador cuya baja está en proceso.
  // Mientras haya una petición activa, se evitan otras bajas.
  public eliminando: number | null = null;

  ngOnInit(): void {
    this.name_user = this.authService.getUserCompleteName();
    this.rol = this.authService.getUserRole();

    this.obtenerAdmins();
  }

  public obtenerAdmins(): void {
    this.cargando = true;

    this.administradoresService.obtenerListaAdmins()
      .pipe(
        finalize(() => {
          this.cargando = false;
        })
      )
      .subscribe({
        next: (response) => {
          this.administradores = response;
        },
        error: () => {
          this.notificationService.error(
            'No se pudo obtener la lista de administradores.'
          );
        },
      });
  }

  public goEditar(idAdmin: number): void {
    if (this.eliminando !== null) {
      return;
    }

    void this.router.navigate([
      '/registro-usuarios',
      'administrador',
      idAdmin,
    ]);
  }

  public delete(idAdmin: number): void {
    if (this.eliminando !== null) {
      return;
    }

    if (this.authService.getUserRole() !== 'administrador') {
      this.notificationService.error(
        'No tienes permisos para desactivar administradores.'
      );
      return;
    }

    const administrador = this.administradores.find(
      registro => registro.id === idAdmin
    );

    if (!administrador) {
      this.notificationService.error(
        'No se encontró el administrador seleccionado.'
      );
      return;
    }

    const nombre = [
      administrador.user.first_name,
      administrador.user.last_name,
    ].join(' ').trim();

    const esMiCuenta =
      administrador.user.id ===
      Number(this.authService.getUserId());

    const mensaje = esMiCuenta
      ? `¿Deseas desactivar tu propia cuenta (${nombre})? ` +
        'Se cerrará tu sesión y no podrás volver a entrar ' +
        'mientras la cuenta esté desactivada.'
      : `¿Deseas desactivar la cuenta de ${nombre}? ` +
        'Sus registros se conservarán, pero ya no podrá ' +
        'iniciar sesión ni aparecerá en esta lista.';

    const confirmado = window.confirm(mensaje);

    if (!confirmado) {
      return;
    }

    this.eliminando = idAdmin;

    this.administradoresService.eliminarAdministrador(idAdmin)
      .pipe(
        finalize(() => {
          this.eliminando = null;
        })
      )
      .subscribe({
        next: () => {
          if (esMiCuenta) {
            // El backend ya desactivó la cuenta e invalidó
            // su token. Ahora limpiamos la sesión local.
            this.authService.destroyUser();

            this.notificationService.success(
              'Tu cuenta fue desactivada. Se cerró la sesión.'
            );

            void this.router.navigate(['/login']);
            return;
          }

          this.notificationService.success(
            'Administrador desactivado correctamente.'
          );

          // Volver a consultar: el backend sólo devuelve
          // administradores con cuentas activas.
          this.obtenerAdmins();
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarErrorBaja(error);
        },
      });
  }

  private mostrarErrorBaja(
    error: HttpErrorResponse
  ): void {
    let mensaje =
      'No se pudo desactivar al administrador.';

    if (error.status === 0) {
      mensaje =
        'No hay conexión con Django. Revisa que esté ejecutándose.';
    } else if (error.status === 401) {
      mensaje =
        'Tu sesión no es válida. Inicia sesión nuevamente.';
    } else if (error.status === 403) {
      mensaje =
        'No tienes permisos para desactivar este administrador.';
    } else if (error.status === 404) {
      mensaje =
        'El administrador no existe o ya está desactivado.';

      this.obtenerAdmins();
    }

    this.notificationService.error(mensaje);
  }
}
