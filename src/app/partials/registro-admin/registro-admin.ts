import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, inject, Input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { AdministradoresService } from '../../services/administradores-service';
import { AuthService } from '../../services/auth-service';
import { NotificationService } from '../../services/tools/notification-service';

import {
  DatosAdministrador,
} from '../../interfaces/usuarios.interfaces';

type DatosAdministradorEdicion = DatosAdministrador & {
  id?: number;
  user_id?: number;
};

type ErroresAdministrador = Partial<
  Record<keyof DatosAdministrador | 'general', string>
>;

@Component({
  selector: 'app-registro-admin',
  imports: [...SHARED_IMPORTS],
  templateUrl: './registro-admin.html',
  styleUrl: './registro-admin.scss',
})
export class RegistroAdmin implements OnInit {
  @Input() rol: string = '';

  @Input() datos_user: DatosAdministradorEdicion =
    {} as DatosAdministradorEdicion;

  private location = inject(Location);
  private router = inject(Router);
  private administradoresService = inject(AdministradoresService);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);

  public admin: DatosAdministrador =
    this.administradoresService.esquemaAdmin();

  public errors: ErroresAdministrador = {};

  public editar: boolean = false;
  public enviando: boolean = false;

  // ID del perfil Administrador, utilizado en la URL del PUT.
  public idAdmin: number = 0;

  public hide_1: boolean = false;
  public hide_2: boolean = false;

  public inputType_1: string = 'password';
  public inputType_2: string = 'password';

  ngOnInit(): void {
    const id = Number(this.datos_user?.id);

    if (Number.isSafeInteger(id) && id > 0) {
      this.editar = true;
      this.idAdmin = id;

      // El componente padre ya obtuvo y aplanó los datos.
      this.admin = {
        ...this.administradoresService.esquemaAdmin(),
        ...this.datos_user,
        rol: 'administrador',
        password: '',
        confirmar_password: '',
      };
    } else {
      this.admin = this.administradoresService.esquemaAdmin();
      this.admin.rol = this.rol || 'administrador';
    }
  }

  public regresar(): void {
    if (this.enviando) {
      return;
    }

    this.location.back();
  }

  public showPassword(): void {
    this.hide_1 = !this.hide_1;
    this.inputType_1 = this.hide_1 ? 'text' : 'password';
  }

  public showPwdConfirmar(): void {
    this.hide_2 = !this.hide_2;
    this.inputType_2 = this.hide_2 ? 'text' : 'password';
  }

  private prepararDatos(): DatosAdministrador {
    return {
      rol: 'administrador',
      clave_admin: String(this.admin.clave_admin ?? '').trim(),
      first_name: String(this.admin.first_name ?? '').trim(),
      last_name: String(this.admin.last_name ?? '').trim(),
      email: String(this.admin.email ?? '').trim().toLowerCase(),
      telefono: String(this.admin.telefono ?? '').replace(/\D/g, ''),
      rfc: String(this.admin.rfc ?? '').trim().toUpperCase(),
      edad: Number(this.admin.edad),
      ocupacion: String(this.admin.ocupacion ?? '').trim(),
      password: this.admin.password ?? '',
      confirmar_password: this.admin.confirmar_password ?? '',
    };
  }

  public registrar(): void {
    if (this.enviando || this.editar) {
      return;
    }

    const datos = this.prepararDatos();

    this.errors = this.administradoresService.validarAdmin(
      datos,
      false
    );

    if (datos.password !== datos.confirmar_password) {
      this.errors.confirmar_password =
        'Las contraseñas no coinciden.';
    }

    if (Object.keys(this.errors).length > 0) {
      return;
    }

    this.enviando = true;

    this.administradoresService.registrarAdmin(datos)
      .pipe(
        finalize(() => {
          this.enviando = false;
        })
      )
      .subscribe({
        next: () => {
          this.notificationService.success(
            'Administrador registrado correctamente.'
          );

          this.admin.password = '';
          this.admin.confirmar_password = '';
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  public actualizar(): void {
    if (this.enviando || !this.editar) {
      return;
    }

    if (!Number.isSafeInteger(this.idAdmin) || this.idAdmin <= 0) {
      this.notificationService.error(
        'No se encontró un ID válido para actualizar.'
      );
      return;
    }

    const datos = this.prepararDatos();

    // En edición no se requieren contraseñas.
    this.errors = this.administradoresService.validarAdmin(
      datos,
      true
    );

    if (Object.keys(this.errors).length > 0) {
      return;
    }

    this.enviando = true;

    this.administradoresService.actualizarAdministrador(
      this.idAdmin,
      datos
    )
      .pipe(
        finalize(() => {
          this.enviando = false;
        })
      )
      .subscribe({
        next: (response) => {
          // Si editamos nuestra propia cuenta, actualizar
          // el nombre y correo guardados en la sesión.
          const idSesion = Number(
            this.authService.getUserId()
          );

          if (response.user.id === idSesion) {
            this.authService.saveUserData({
              id: response.user.id,
              email: response.user.email,
              first_name: response.user.first_name,
              last_name: response.user.last_name,
              token: this.authService.getSessionToken(),
              rol: this.authService.getUserRole(),
            });
          }

          this.notificationService.success(
            'Administrador actualizado correctamente.'
          );

          void this.router.navigate(['/administrador']);
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  private mostrarError(error: HttpErrorResponse): void {
    this.errors = {};

    if (error.status === 0) {
      this.errors.general =
        'No se pudo conectar con Django. Revisa que esté ejecutándose.';
    } else if (error.status === 400) {
      const detalles: unknown = error.error;

      if (
        detalles &&
        typeof detalles === 'object' &&
        !Array.isArray(detalles)
      ) {
        const errores: Record<string, string> = {};

        for (const [campo, valor] of Object.entries(detalles)) {
          const esGeneral = [
            'detail',
            'details',
            'message',
            'non_field_errors',
          ].includes(campo);

          errores[esGeneral ? 'general' : campo] =
            this.textoError(valor);
        }

        this.errors = errores;
      } else {
        this.errors.general =
          'Revisa los datos ingresados.';
      }
    } else if (error.status === 401) {
      this.errors.general =
        'Tu sesión no es válida. Inicia sesión nuevamente.';
    } else if (error.status === 403) {
      this.errors.general =
        'No tienes permisos para realizar esta operación.';
    } else if (error.status === 404) {
      this.errors.general =
        'El administrador no existe o está desactivado.';
    } else {
      this.errors.general =
        'No se pudieron guardar los datos. Revisa la terminal de Django.';
    }

    const mensaje = Object.values(this.errors)
      .filter(Boolean)
      .join(' ');

    this.notificationService.error(
      mensaje || 'No se pudieron guardar los datos.'
    );
  }

  private textoError(valor: unknown): string {
    if (typeof valor === 'string') {
      return valor;
    }

    if (Array.isArray(valor)) {
      return valor
        .map(elemento => this.textoError(elemento))
        .join(' ');
    }

    if (valor && typeof valor === 'object') {
      return Object.values(valor)
        .map(elemento => this.textoError(elemento))
        .join(' ');
    }

    return String(valor ?? '');
  }

  public soloLetras(event: KeyboardEvent): void {
    // Permite letras, acentos, espacios, guiones y apóstrofes.
    // Las teclas especiales, como Backspace, se conservan.
    if (
      event.key.length === 1 &&
      !/^[\p{L}\p{M}\s'-]$/u.test(event.key)
    ) {
      event.preventDefault();
    }
  }
}
