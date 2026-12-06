import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, inject, Input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';

import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { AlumnosService } from '../../services/alumnos-service';
import { AuthService } from '../../services/auth-service';
import { NotificationService } from '../../services/tools/notification-service';
import { DatosAlumno } from '../../interfaces/usuarios.interfaces';

type DatosAlumnoEdicion = DatosAlumno & {
  user_id?: number;
};

@Component({
  selector: 'app-registro-alumnos',
  imports: [...SHARED_IMPORTS],
  templateUrl: './registro-alumnos.html',
  styleUrl: './registro-alumnos.scss',
})
export class RegistroAlumnos implements OnInit {
  @Input() rol: string = '';

  @Input() datos_user: DatosAlumnoEdicion =
    {} as DatosAlumnoEdicion;

  private location = inject(Location);
  private router = inject(Router);
  private alumnosService = inject(AlumnosService);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);

  public alumno: DatosAlumno =
    this.alumnosService.esquemaAlumno();

  public errors: Record<string, string> = {};
  public editar: boolean = false;
  public enviando: boolean = false;

  // ID del perfil Alumno, utilizado en la URL del PUT.
  public idAlumno: number = 0;

  // El calendario utiliza Date; la API recibe YYYY-MM-DD.
  public fechaVisual: Date | null = null;
  public minDateAlumno!: Date;
  public maxDateAlumno!: Date;

  public hide_1: boolean = false;
  public hide_2: boolean = false;
  public inputType_1: string = 'password';
  public inputType_2: string = 'password';

  ngOnInit(): void {
    const hoy = new Date();

    // Permitir edades completas entre 15 y 100 años.
    this.minDateAlumno = new Date(
      hoy.getFullYear() - 101,
      hoy.getMonth(),
      hoy.getDate() + 1
    );

    this.maxDateAlumno = new Date(
      hoy.getFullYear() - 15,
      hoy.getMonth(),
      hoy.getDate()
    );

    const id = Number(this.datos_user?.id);

    if (Number.isSafeInteger(id) && id > 0) {
      this.editar = true;
      this.idAlumno = id;

      this.alumno = {
        ...this.alumnosService.esquemaAlumno(),
        ...this.datos_user,
        password: '',
        confirmar_password: '',
      };

      this.fechaVisual = this.convertirFecha(
        this.alumno.fecha_nacimiento
      );

      this.actualizarEdad();
    } else {
      this.alumno = this.alumnosService.esquemaAlumno();
    }
  }

  private convertirFecha(valor: unknown): Date | null {
    if (valor instanceof Date) {
      return Number.isNaN(valor.getTime())
        ? null
        : new Date(valor.getTime());
    }

    if (typeof valor !== 'string') {
      return null;
    }

    // Interpretar la fecha como fecha local para evitar
    // que la zona horaria cambie el día mostrado.
    const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);

    if (!partes) {
      return null;
    }

    const anio = Number(partes[1]);
    const mes = Number(partes[2]) - 1;
    const dia = Number(partes[3]);

    const fecha = new Date(anio, mes, dia);

    if (
      fecha.getFullYear() !== anio ||
      fecha.getMonth() !== mes ||
      fecha.getDate() !== dia
    ) {
      return null;
    }

    return fecha;
  }

  private calcularEdad(fecha: Date): number {
    const hoy = new Date();

    return hoy.getFullYear() - fecha.getFullYear() - (
      hoy.getMonth() < fecha.getMonth() ||
      (
        hoy.getMonth() === fecha.getMonth() &&
        hoy.getDate() < fecha.getDate()
      )
        ? 1
        : 0
    );
  }

  public actualizarEdad(): void {
    const fecha = this.fechaVisual;

    if (
      !(fecha instanceof Date) ||
      Number.isNaN(fecha.getTime())
    ) {
      this.alumno.edad = 0;
      return;
    }

    this.alumno.edad = this.calcularEdad(fecha);
  }

  private prepararDatos(): DatosAlumno | null {
    const fecha = this.fechaVisual;

    if (
      !(fecha instanceof Date) ||
      Number.isNaN(fecha.getTime())
    ) {
      this.errors['fecha_nacimiento'] =
        'Selecciona una fecha de nacimiento válida.';
      return null;
    }

    const edad = this.calcularEdad(fecha);

    if (edad < 15 || edad > 100) {
      this.errors['fecha_nacimiento'] =
        'La edad del alumno debe estar entre 15 y 100 años.';
      return null;
    }

    this.alumno.edad = edad;

    const fechaTexto = [
      fecha.getFullYear(),
      String(fecha.getMonth() + 1).padStart(2, '0'),
      String(fecha.getDate()).padStart(2, '0'),
    ].join('-');

    return {
      matricula: String(
        this.alumno.matricula ?? ''
      ).trim(),
      first_name: String(
        this.alumno.first_name ?? ''
      ).trim(),
      last_name: String(
        this.alumno.last_name ?? ''
      ).trim(),
      email: String(
        this.alumno.email ?? ''
      ).trim().toLowerCase(),
      fecha_nacimiento: fechaTexto,
      curp: String(
        this.alumno.curp ?? ''
      ).trim().toUpperCase(),
      rfc: String(
        this.alumno.rfc ?? ''
      ).trim().toUpperCase(),
      edad,
      telefono: String(
        this.alumno.telefono ?? ''
      ).replace(/\D/g, ''),
      ocupacion: String(
        this.alumno.ocupacion ?? ''
      ).trim(),
      password: this.alumno.password ?? '',
      confirmar_password:
        this.alumno.confirmar_password ?? '',
    };
  }

  public registrar(): void {
    if (!this.editar) {
      this.guardar();
    }
  }

  public actualizar(): void {
    if (this.editar) {
      this.guardar();
    }
  }

  private guardar(): void {
    if (this.enviando) {
      return;
    }

    this.errors = {};

    if (
      this.editar &&
      (
        !Number.isSafeInteger(this.idAlumno) ||
        this.idAlumno <= 0
      )
    ) {
      this.notificationService.error(
        'No se encontró un ID válido para actualizar.'
      );
      return;
    }

    const datos = this.prepararDatos();

    if (!datos) {
      return;
    }

    this.errors = this.alumnosService.validarAlumno(
      datos,
      this.editar
    );

    if (
      !this.editar &&
      datos.password !== datos.confirmar_password
    ) {
      this.errors['confirmar_password'] =
        'Las contraseñas no coinciden.';
    }

    if (Object.keys(this.errors).length > 0) {
      return;
    }

    this.enviando = true;

    const peticion: Observable<unknown> = this.editar
      ? this.alumnosService.actualizarAlumno(
          this.idAlumno,
          datos
        )
      : this.alumnosService.registrarAlumno(datos);

    peticion
      .pipe(
        finalize(() => {
          this.enviando = false;
        })
      )
      .subscribe({
        next: () => {
          if (this.editar) {
            this.actualizarSesionPropia(datos);

            this.notificationService.success(
              'Alumno actualizado correctamente.'
            );

            void this.router.navigate(['/alumnos']);
          } else {
            this.notificationService.success(
              'Alumno registrado correctamente.'
            );

            this.alumno.password = '';
            this.alumno.confirmar_password = '';
          }
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  private actualizarSesionPropia(
    datos: DatosAlumno
  ): void {
    const idCuenta = Number(this.datos_user.user_id);

    const idSesion = Number(
      this.authService.getUserId()
    );

    if (idCuenta > 0 && idCuenta === idSesion) {
      this.authService.saveUserData({
        id: idCuenta,
        first_name: datos.first_name,
        last_name: datos.last_name,
        email: datos.email,
        token: this.authService.getSessionToken(),
        rol: this.authService.getUserRole(),
      });
    }
  }

  public showPassword(): void {
    this.hide_1 = !this.hide_1;
    this.inputType_1 = this.hide_1 ? 'text' : 'password';
  }

  public showPwdConfirmar(): void {
    this.hide_2 = !this.hide_2;
    this.inputType_2 = this.hide_2 ? 'text' : 'password';
  }

  public regresar(): void {
    if (!this.enviando) {
      this.location.back();
    }
  }

  public soloLetras(event: KeyboardEvent): void {
    if (
      event.key.length === 1 &&
      !/^[\p{L}\p{M}\s'-]$/u.test(event.key)
    ) {
      event.preventDefault();
    }
  }

  private mostrarError(
    error: HttpErrorResponse
  ): void {
    this.errors = {};

    if (error.status === 0) {
      this.errors['general'] =
        'No se pudo conectar con Django. Revisa que esté ejecutándose.';
    } else if (error.status === 400) {
      const detalles: unknown = error.error;

      if (
        detalles &&
        typeof detalles === 'object' &&
        !Array.isArray(detalles)
      ) {
        for (const [campo, valor] of Object.entries(detalles)) {
          const esGeneral = [
            'detail',
            'details',
            'message',
            'non_field_errors',
          ].includes(campo);

          this.errors[esGeneral ? 'general' : campo] =
            this.textoError(valor);
        }
      } else {
        this.errors['general'] =
          'Revisa los datos ingresados.';
      }
    } else if (error.status === 401) {
      this.errors['general'] =
        'Tu sesión no es válida. Inicia sesión nuevamente.';
    } else if (error.status === 403) {
      this.errors['general'] =
        'No tienes permisos para realizar esta operación.';
    } else if (error.status === 404) {
      this.errors['general'] =
        'El alumno no existe o está desactivado.';
    } else {
      this.errors['general'] =
        'No se pudieron guardar los datos. Revisa la terminal de Django.';
    }

    this.notificationService.error(
      Object.values(this.errors).join(' ') ||
      'No se pudieron guardar los datos.'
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
}
