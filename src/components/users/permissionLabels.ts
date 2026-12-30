import type { PermissionDto } from "@/lib/dto/PermissionDto";

/** Columnas de la grilla: el método HTTP que controla la API y cómo se lee. */
export const ACTIONS = [
  { id: "GET", label: "Ver" },
  { id: "POST", label: "Crear o usar" },
  { id: "PATCH", label: "Editar" },
  { id: "DELETE", label: "Borrar" },
] as const;

const RESOURCES: Record<string, string> = {
  APPS: "Aplicaciones",
  REPOSITORY: "Repositorio",
  REPOSITORYMODERATOR: "Moderación del repositorio",
  SCENARIO: "Escenarios",
  ALERT: "Alertas",
  MONITORING: "Monitoreo",
  REPORTS: "Estadísticas",
  NOTIFICATIONS: "Notificaciones",
  GROUPS: "Grupos",
  TASKS: "Tareas",
  USERS: "Usuarios",
  ROLES: "Roles",
  PERMISSIONS: "Permisos",
  ACTION: "Historial de acciones",
  RULES: "Reglas de alerta",
  OPA: "Políticas (OPA)",
};

const ORDER = Object.keys(RESOURCES);

export interface PermissionRow {
  object: string;
  label: string;
  permissions: PermissionDto[];
}

/** Una fila por recurso. Los que el front no conoce van al final, con el nombre de la API. */
export function groupPermissions(permissions: PermissionDto[]): PermissionRow[] {
  const position = (object: string) => (ORDER.includes(object) ? ORDER.indexOf(object) : ORDER.length);
  return [...new Set(permissions.map((permission) => permission.object))]
    .sort((a, b) => position(a) - position(b) || a.localeCompare(b))
    .map((object) => ({
      object,
      label: RESOURCES[object] ?? object,
      permissions: permissions.filter((permission) => permission.object === object),
    }));
}
