import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { SHARED_IMPORTS } from '../../shared/shared.imports';
import { PageHeader } from '../../partials/page-header/page-header';
import { AuthService } from '../../services/auth-service';
import { AlumnosService } from '../../services/alumnos-service';
import { NotificationService } from '../../services/tools/notification-service';
import { AlumnoApi } from '../../interfaces/usuarios.interfaces';

@Component({
  selector: 'app-alumnos-screen',
  imports: [...SHARED_IMPORTS, PageHeader],
  templateUrl: './alumnos-screen.html',
  styleUrl: './alumnos-screen.scss',
})
export class AlumnosScreen implements OnInit {
  private authService = inject(AuthService);
  private alumnosService = inject(AlumnosService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);

  public name_user: string = '';
  public rol: string = '';
  public cargando: boolean = false;
  public filtro: string = '';

  // Evitar varias eliminaciones simultáneas.
  public eliminando: number | null = null;

  public displayedColumns: string[] = [
    'id',
    'matricula',
    'nombre',
    'apellidos',
    'email',
    'fecha_nacimiento',
    'curp',
    'rfc',
    'edad',
    'telefono',
    'ocupacion',
    'editar',
    'eliminar',
  ];

  public dataSource = new MatTableDataSource<AlumnoApi>([]);

  @ViewChild(MatPaginator)
  set paginator(paginator: MatPaginator | undefined) {
    this.dataSource.paginator = paginator ?? null;
  }

  @ViewChild(MatSort)
  set sort(sort: MatSort | undefined) {
    this.dataSource.sort = sort ?? null;
  }

  ngOnInit(): void {
    this.name_user = this.authService.getUserCompleteName();
    this.rol = this.authService.getUserRole();

    this.dataSource.sortingDataAccessor = (alumno, columna) => {
      switch (columna) {
        case 'id':
          return alumno.id;

        case 'matricula':
          return this.normalizar(
            String(alumno.matricula ?? '')
          );

        case 'nombre':
          return this.normalizar(
            alumno.user.first_name
          );

        case 'apellidos':
          return this.normalizar(
            alumno.user.last_name
          );

        default:
          return '';
      }
    };

    this.dataSource.filterPredicate = (alumno, filtro) => {
      const nombreCompleto = this.normalizar(
        `${alumno.user.first_name} ${alumno.user.last_name}`
      );

      return filtro
        .split(/\s+/)
        .every(palabra => nombreCompleto.includes(palabra));
    };

    this.obtenerAlumnos();
  }

  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('es')
      .trim();
  }

  public aplicarFiltro(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.filtro = input.value;
    this.dataSource.filter = this.normalizar(this.filtro);
    this.dataSource.paginator?.firstPage();
  }

  public obtenerAlumnos(): void {
    this.cargando = true;

    this.alumnosService.obtenerListaAlumnos()
      .pipe(
        finalize(() => {
          this.cargando = false;
        })
      )
      .subscribe({
        next: (response) => {
          this.dataSource.data = response;
        },
        error: () => {
          this.notificationService.error(
            'No se pudo obtener la lista de alumnos.'
          );
        },
      });
  }

  public goEditar(
    idAlumno: number,
    idUsuario: number
  ): void {
    if (this.eliminando !== null) {
      return;
    }

    const idSesion = Number(
      this.authService.getUserId()
    );

    const rolSesion = this.authService.getUserRole();

    const permitido =
      rolSesion === 'administrador' ||
      (
        rolSesion === 'alumno' &&
        idSesion === idUsuario
      );

    if (!permitido) {
      this.notificationService.error(
        'No tienes permisos para editar este alumno.'
      );
      return;
    }

    void this.router.navigate([
      '/registro-usuarios',
      'alumno',
      idAlumno,
    ]);
  }

  public delete(
    idAlumno: number,
    idUsuario: number
  ): void {
    if (this.eliminando !== null) {
      return;
    }

    const idSesion = Number(
      this.authService.getUserId()
    );

    const rolSesion = this.authService.getUserRole();

    const permitido =
      rolSesion === 'administrador' ||
      (
        rolSesion === 'alumno' &&
        idSesion === idUsuario
      );

    if (!permitido) {
      this.notificationService.error(
        'No tienes permisos para eliminar este alumno.'
      );
      return;
    }

    const alumno = this.dataSource.data.find(
      registro =>
        registro.id === idAlumno &&
        registro.user.id === idUsuario
    );

    if (!alumno) {
      this.notificationService.error(
        'No se encontró el alumno seleccionado.'
      );
      return;
    }

    const nombre = [
      alumno.user.first_name,
      alumno.user.last_name,
    ].join(' ').trim();

    const esMiCuenta = idUsuario === idSesion;

    const mensaje = esMiCuenta
      ? `¿Deseas eliminar tu propia cuenta (${nombre})? ` +
        'Se eliminarán tu cuenta y tu perfil de alumno. ' +
        'Se cerrará tu sesión. Esta acción no se puede deshacer.'
      : `¿Deseas eliminar a ${nombre}? ` +
        'Se eliminarán su cuenta y su perfil de alumno. ' +
        'Esta acción no se puede deshacer.';

    if (!window.confirm(mensaje)) {
      return;
    }

    this.eliminando = idAlumno;

    this.alumnosService.eliminarAlumno(idAlumno)
      .pipe(
        finalize(() => {
          this.eliminando = null;
        })
      )
      .subscribe({
        next: () => {
          if (esMiCuenta) {
            this.authService.destroyUser();

            this.notificationService.success(
              'Tu cuenta fue eliminada. Se cerró la sesión.'
            );

            void this.router.navigate(['/login']);
            return;
          }

          this.notificationService.success(
            'Alumno eliminado correctamente.'
          );

          this.obtenerAlumnos();
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarErrorEliminacion(error);
        },
      });
  }

  private mostrarErrorEliminacion(
    error: HttpErrorResponse
  ): void {
    let mensaje = 'No se pudo eliminar al alumno.';

    if (error.status === 0) {
      mensaje =
        'No hay conexión con Django. Revisa que esté ejecutándose.';
    } else if (error.status === 401) {
      mensaje =
        'Tu sesión no es válida. Inicia sesión nuevamente.';
    } else if (error.status === 403) {
      mensaje =
        'No tienes permisos para eliminar este alumno.';
    } else if (error.status === 404) {
      mensaje =
        'El alumno no existe o ya fue eliminado.';

      this.obtenerAlumnos();
    }

    this.notificationService.error(mensaje);
  }
}
