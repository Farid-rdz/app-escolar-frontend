import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { Component, inject, Input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';

import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { MaestrosService } from '../../services/maestros-service';
import { AuthService } from '../../services/auth-service';
import { NotificationService } from '../../services/tools/notification-service';
import { DatosMaestro } from '../../interfaces/usuarios.interfaces';

type DatosMaestroEdicion = DatosMaestro & {
  user_id?: number;
  materias_array?: string[];
};

@Component({
  selector: 'app-registro-maestros',
  imports: [...SHARED_IMPORTS],
  templateUrl: './registro-maestros.html',
  styleUrl: './registro-maestros.scss',
})
export class RegistroMaestros implements OnInit {
  @Input() rol: string = '';

  @Input() datos_user: DatosMaestroEdicion =
    {} as DatosMaestroEdicion;

  private location = inject(Location);
  private router = inject(Router);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);

  public maestrosService = inject(MaestrosService);

  public maestro: DatosMaestro =
    this.maestrosService.esquemaMaestro();

  public errors: Record<string, string> = {};
  public editar: boolean = false;
  public enviando: boolean = false;

  // ID del perfil Maestro, utilizado en la URL del PUT.
  public idMaestro: number = 0;

  // El calendario utiliza Date; la API recibe YYYY-MM-DD.
  public fechaVisual: Date | null = null;
  public minDateMaestro!: Date;
  public maxDateMaestro!: Date;

  public hide_1: boolean = false;
  public hide_2: boolean = false;
  public inputType_1: string = 'password';
  public inputType_2: string = 'password';

  public materiasDisponibles: string[] = [];
  public areasInvestigacion =
    this.maestrosService.areasInvestigacion;

  ngOnInit(): void {
    const hoy = new Date();

    // Permitir edades completas entre 20 y 100 años.
    this.minDateMaestro = new Date(
      hoy.getFullYear() - 101,
      hoy.getMonth(),
      hoy.getDate() + 1
    );

    this.maxDateMaestro = new Date(
      hoy.getFullYear() - 20,
      hoy.getMonth(),
      hoy.getDate()
    );

    const id = Number(this.datos_user?.id);

    if (Number.isSafeInteger(id) && id > 0) {
      this.editar = true;
      this.idMaestro = id;

      const materias = this.datos_user.materias_json
        ?? this.datos_user.materias_array
        ?? [];

      this.maestro = {
        ...this.maestrosService.esquemaMaestro(),
        ...this.datos_user,
        area_investigacion: String(
          this.datos_user.area_investigacion ?? ''
        ),
        materias_json: [...materias],
        password: '',
        confirmar_password: '',
      };

      this.fechaVisual = this.convertirFecha(
        this.maestro.fecha_nacimiento
      );
    } else {
      this.maestro = this.maestrosService.esquemaMaestro();
    }

    // Conservar también materias guardadas que ya no estén
    // dentro del catálogo actual.
    this.materiasDisponibles = [
      ...new Set([
        ...this.maestrosService.catalogoMaterias,
        ...(this.maestro.materias_json ?? []),
      ]),
    ];
  }

  public get areaNoCatalogada(): boolean {
    const actual = String(
      this.maestro.area_investigacion ?? ''
    );

    return actual !== '' &&
      !this.areasInvestigacion.some(
        area => String(area.id) === actual
      );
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

    // Interpretar la fecha como fecha local, evitando que
    // la zona horaria cambie el día mostrado.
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

  private prepararDatos(): DatosMaestro | null {
    const fecha = this.fechaVisual;

    if (
      !(fecha instanceof Date) ||
      Number.isNaN(fecha.getTime())
    ) {
      this.errors['fecha_nacimiento'] =
        'Selecciona una fecha de nacimiento válida.';
      return null;
    }

    const hoy = new Date();

    const edad = hoy.getFullYear() - fecha.getFullYear() - (
      hoy.getMonth() < fecha.getMonth() ||
      (
        hoy.getMonth() === fecha.getMonth() &&
        hoy.getDate() < fecha.getDate()
      )
        ? 1
        : 0
    );

    if (edad < 20 || edad > 100) {
      this.errors['fecha_nacimiento'] =
        'La edad del maestro debe estar entre 20 y 100 años.';
      return null;
    }

    const fechaTexto = [
      fecha.getFullYear(),
      String(fecha.getMonth() + 1).padStart(2, '0'),
      String(fecha.getDate()).padStart(2, '0'),
    ].join('-');

    return {
      id_trabajador: String(
        this.maestro.id_trabajador ?? ''
      ).trim(),
      first_name: String(
        this.maestro.first_name ?? ''
      ).trim(),
      last_name: String(
        this.maestro.last_name ?? ''
      ).trim(),
      email: String(
        this.maestro.email ?? ''
      ).trim().toLowerCase(),
      fecha_nacimiento: fechaTexto,
      telefono: String(
        this.maestro.telefono ?? ''
      ).replace(/\D/g, ''),
      rfc: String(
        this.maestro.rfc ?? ''
      ).trim().toUpperCase(),
      cubiculo: String(
        this.maestro.cubiculo ?? ''
      ).trim(),
      area_investigacion: String(
        this.maestro.area_investigacion ?? ''
      ),
      materias_json: [
        ...(this.maestro.materias_json ?? []),
      ],
      password: this.maestro.password ?? '',
      confirmar_password:
        this.maestro.confirmar_password ?? '',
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
        !Number.isSafeInteger(this.idMaestro) ||
        this.idMaestro <= 0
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

    this.errors = this.maestrosService.validarMaestro(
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
      ? this.maestrosService.actualizarMaestro(
          this.idMaestro,
          datos
        )
      : this.maestrosService.registrarMaestro(datos);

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
              'Maestro actualizado correctamente.'
            );

            void this.router.navigate(['/maestros']);
          } else {
            this.notificationService.success(
              'Maestro registrado correctamente.'
            );

            this.maestro.password = '';
            this.maestro.confirmar_password = '';
          }
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  private actualizarSesionPropia(
    datos: DatosMaestro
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

  public onCheckboxChange(
    event: Event,
    materia: string
  ): void {
    const checkbox = event.target as HTMLInputElement;
    const seleccionadas = this.maestro.materias_json ?? [];

    if (checkbox.checked) {
      this.maestro.materias_json = [
        ...new Set([...seleccionadas, materia]),
      ];
    } else {
      this.maestro.materias_json =
        seleccionadas.filter(valor => valor !== materia);
    }
  }

  public isMateriaSeleccionada(
    materia: string
  ): boolean {
    return this.maestro.materias_json
      ?.includes(materia) ?? false;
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

          const destino = esGeneral
            ? 'general'
            : campo === 'materias_array'
              ? 'materias_json'
              : campo;

          this.errors[destino] = this.textoError(valor);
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
        'El maestro no existe o está desactivado.';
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
