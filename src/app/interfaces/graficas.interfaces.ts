// Cada elemento representa una categoría y su cantidad.
export interface DatoGrafica {
  etiqueta: string;
  total: number;
}

// Estructura del JSON que devuelve GET /estadisticas/.
export interface EstadisticasApi {
  usuarios_por_rol: {
    administradores: number;
    maestros: number;
    alumnos: number;
  };

  materias_mas_impartidas: DatoGrafica[];
  maestros_por_area: DatoGrafica[];
  alumnos_por_edad: DatoGrafica[];
}