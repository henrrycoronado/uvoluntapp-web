/** Íconos de la barra lateral (Figma · 06 Iconografía), servidos desde /icons. */
const icons: Record<string, string> = {
  // Espacio personal
  inicio: 'inicio',
  programas: 'programas',
  actividades: 'actividades',
  inscripciones: 'inscripciones',
  perfil: 'usuarios',
  // Consola
  resumen: 'inicio',
  periodos: 'periodos',
  agregacion: 'roles',
  planificacion: 'actividades',
  registros: 'asistencias',
  compromisos: 'compromisos',
  seguimientos: 'acreditacion',
  financiero: 'presupuestos',
  usuarios: 'usuarios',
  aprobaciones: 'solicitudes',
  asignaciones: 'roles',
  administradores: 'roles',
  reportes: 'reportes',
  auditoria: 'auditoria',
}

export const navIcon = (id: string): string | undefined => (icons[id] ? `/icons/${icons[id]}.svg` : undefined)
