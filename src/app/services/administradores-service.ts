import { Observable } from 'rxjs';
import { AdministradorApi } from '../interfaces/usuarios.interfaces';
import { environment } from '../../environments/environment';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from './auth-service';
import { ErrorsService } from './tools/errors-service';
import { ValidatorService } from './tools/validator-service';
import { DatosAdministrador } from '../interfaces/usuarios.interfaces';

@Injectable({
  providedIn: 'root',
})
export class AdministradoresService {
  //Inyectar los servicios para validaciones y errores
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private validatorService = inject(ValidatorService);
  private errorService = inject(ErrorsService);

  // Método para los headers de autenticación que sirven para enviar el token de sesión en las solicitudes HTTP
  private getAuthHeaders(): HttpHeaders {
    const token = this.authService.getSessionToken();
    return token
      ? new HttpHeaders({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` })
      : new HttpHeaders({ 'Content-Type': 'application/json' });

  }

  //Método para definir el esquema de validación para los datos del administrador
  public esquemaAdmin(): DatosAdministrador {
    return {
      rol: '',
      clave_admin: '',
      first_name: '',
      last_name: '',
      email: '',
      password: '',
      confirmar_password: '',
      telefono: '',
      rfc: '',
      edad: 0,
      ocupacion: ''
    };
  }

  public validarAdmin(data: DatosAdministrador, editar: boolean){

    // Lógica de validación para los datos del administrador
    const error: any = {};

    //Validaciones
    if(!this.validatorService.required(data["clave_admin"])){
      error["clave_admin"] = this.errorService.required;
    }

    if(!this.validatorService.required(data["first_name"])){
      error["first_name"] = this.errorService.required;
    }

    if(!this.validatorService.required(data["last_name"])){
      error["last_name"] = this.errorService.required;
    }

    if(!this.validatorService.required(data["email"])){
      error["email"] = this.errorService.required;
    }else if(!this.validatorService.max(data["email"], 40)){
      error["email"] = this.errorService.max(40);
    }else if (!this.validatorService.email(data['email'])) {
      error['email'] = this.errorService.email;
    }

    if(!editar){
      if(!this.validatorService.required(data["password"])){
        error["password"] = this.errorService.required;
      }

      if(!this.validatorService.required(data["confirmar_password"])){
        error["confirmar_password"] = this.errorService.required;
      }
    }

    //Validación de que las contraseñas coincidan
    if (data.password && data.confirmar_password && data.password !== data.confirmar_password) {
      error['confirmar_password'] = 'Las contraseñas no coinciden';
    }

    if(!this.validatorService.required(data["rfc"])){
      error["rfc"] = this.errorService.required;
    }else if(!this.validatorService.min(data["rfc"], 12)){
      error["rfc"] = this.errorService.min(12);
    }else if(!this.validatorService.max(data["rfc"], 13)){
      error["rfc"] = this.errorService.max(13);
    }

    if(!this.validatorService.required(data["edad"])){
      error["edad"] = this.errorService.required;
    }else if(!this.validatorService.numeric(data["edad"])){
      error["edad"] = "El formato es solo números";
    }else if(data["edad"]<18){
      error["edad"] = "La edad debe ser mayor o igual a 18";
    }

    if(!this.validatorService.required(data["telefono"])){
      error["telefono"] = this.errorService.required;
    }

    if(!this.validatorService.required(data["ocupacion"])){
      error["ocupacion"] = this.errorService.required;
    }

    //Return JSON con los errores encontrados, si no hay errores el JSON estará vacío
    return error;
  }
  // HttpClient envía JSON; el formulario se suscribe para ejecutar la petición.
  public registrarAdmin(data: DatosAdministrador) {
    return this.http.post<{id: number; user_id: number; message: string}>(
      `${environment.url_api}/api/administradores/`, data
    );
  }
  public obtenerListaAdmins(): Observable<AdministradorApi[]> {
    return this.http.get<AdministradorApi[]>(`${environment.url_api}/lista-admins/`);
  }
  // Obtener un administrador para llenar el formulario de edición.
public obtenerAdministrador(id: number) {
  return this.http.get<AdministradorApi>(
    `${environment.url_api}/api/administradores/${id}/`
  );
}

// Actualizar los datos del administrador.
public actualizarAdministrador(
  id: number,
  data: DatosAdministrador
) {
  return this.http.put<AdministradorApi>(
    `${environment.url_api}/api/administradores/${id}/`,
    data
  );
}

// Desactivar la cuenta conservando su registro.
public eliminarAdministrador(id: number) {
  return this.http.delete<void>(
    `${environment.url_api}/api/administradores/${id}/`
  );
}
}
