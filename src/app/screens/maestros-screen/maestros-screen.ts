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
import { MaestrosService } from '../../services/maestros-service';
import { NotificationService } from '../../services/tools/notification-service';
import { MaestroApi } from '../../interfaces/usuarios.interfaces';

@Component({
  selector: 'app-maestros-screen',
  imports: [...SHARED_IMPORTS, PageHeader],
  templateUrl: './maestros-screen.html',
  styleUrl: './maestros-screen.scss',
})
export class MaestrosScreen implements OnInit {
  private authService = inject(AuthService);
  private maestrosService = inject(MaestrosService);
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
    'id_trabajador',
    'nombre',
    'apellidos',
    'email',
    'fecha_nacimiento',
    'telefono',
    'rfc',
    'cubiculo',
    'area_investigacion',
    'editar',
    'eliminar',
  ];

  public dataSource = new MatTableDataSource<MaestroApi>([]);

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

    this.dataSource.sortingDataAccessor = (maestro, columna) => {
      switch (columna) {
        case 'id':
          return maestro.id;

        case 'id_trabajador':
          return this.normalizar(
            String(maestro.id_trabajador ?? '')
          );

        case 'nombre':
          return this.normalizar(
            maestro.user.first_name
          );

        case 'apellidos':
          return this.normalizar(
            maestro.user.last_name
          );

        default:
          return '';
      }
    };

    this.dataSource.filterPredicate = (maestro, filtro) => {
      const nombreCompleto = this.normalizar(
        `${maestro.user.first_name} ${maestro.user.last_name}`
      );

      return filtro
        .split(/\s+/)
        .every(palabra => nombreCompleto.includes(palabra));
    };

    this.obtenerMaestros();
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

  public obtenerMaestros(): void {
    this.cargando = true;

    this.maestrosService.obtenerListaMaestros()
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
            'No se pudo obtener la lista de maestros.'
          );
        },
      });
  }

  public goEditar(
    idMaestro: number,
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
        rolSesion === 'maestro' &&
        idSesion === idUsuario
      );

    if (!permitido) {
      this.notificationService.error(
        'No tienes permisos para editar este maestro.'
      );
      return;
    }

    void this.router.navigate([
      '/registro-usuarios',
      'maestro',
      idMaestro,
    ]);
  }

  public delete(
    idMaestro: number,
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
        rolSesion === 'maestro' &&
        idSesion === idUsuario
      );

    if (!permitido) {
      this.notificationService.error(
        'No tienes permisos para eliminar este maestro.'
      );
      return;
    }

    const maestro = this.dataSource.data.find(
      registro =>
        registro.id === idMaestro &&
        registro.user.id === idUsuario
    );

    if (!maestro) {
      this.notificationService.error(
        'No se encontró el maestro seleccionado.'
      );
      return;
    }

    const nombre = [
      maestro.user.first_name,
      maestro.user.last_name,
    ].join(' ').trim();

    const esMiCuenta = idUsuario === idSesion;

    const mensaje = esMiCuenta
      ? `¿Deseas eliminar tu propia cuenta (${nombre})? ` +
        'Se eliminarán tu cuenta y tu perfil de maestro. ' +
        'Se cerrará tu sesión. Esta acción no se puede deshacer.'
      : `¿Deseas eliminar a ${nombre}? ` +
        'Se eliminarán su cuenta y su perfil de maestro. ' +
        'Esta acción no se puede deshacer.';

    if (!window.confirm(mensaje)) {
      return;
    }

    this.eliminando = idMaestro;

    this.maestrosService.eliminarMaestro(idMaestro)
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
            'Maestro eliminado correctamente.'
          );

          this.obtenerMaestros();
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarErrorEliminacion(error);
        },
      });
  }

  private mostrarErrorEliminacion(
    error: HttpErrorResponse
  ): void {
    let mensaje = 'No se pudo eliminar al maestro.';

    if (error.status === 0) {
      mensaje =
        'No hay conexión con Django. Revisa que esté ejecutándose.';
    } else if (error.status === 401) {
      mensaje =
        'Tu sesión no es válida. Inicia sesión nuevamente.';
    } else if (error.status === 403) {
      mensaje =
        'No tienes permisos para eliminar este maestro.';
    } else if (error.status === 404) {
      mensaje =
        'El maestro no existe o ya fue eliminado.';

      this.obtenerMaestros();
    }

    this.notificationService.error(mensaje);
  }
}
