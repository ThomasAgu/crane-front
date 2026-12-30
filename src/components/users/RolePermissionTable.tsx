'use client';

import { useCallback, useEffect, useState } from 'react';
import type { RolesDto } from '@/lib/dto/RolesDto';
import type { PermissionDto } from '@/lib/dto/PermissionDto';
import { RoleService } from '@/lib/api/roleService';
import { PermissionService } from '@/lib/api/permissionService';
import { usePermissions } from '@/hooks/usePermissions';
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import type { AlertSeverity } from "@/components/ui/AlertSnackbar";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/ScreenState";
import { ACTIONS, groupPermissions } from './permissionLabels';
import styles from './users.module.css';

interface Props {
  roles: RolesDto[];
  roleId: number | null;
  onRoleChange: (roleId: number) => void;
  /** Hay permisos guardados que la API todavía no aplica. */
  pendingChanges: boolean;
  onPendingChange: (pending: boolean) => void;
  onShowAlert: (message: string, severity: AlertSeverity, title?: string) => void;
}

const getMessage = (error: unknown) => (error instanceof Error ? error.message : 'Intentalo de nuevo.');

export const RolePermissionsTable = ({ roles, roleId, onRoleChange, pendingChanges, onPendingChange, onShowAlert }: Props) => {
  const { refreshPermissions } = usePermissions();
  const [permissions, setPermissions] = useState<PermissionDto[]>([]);
  const [assigned, setAssigned] = useState<{ roleId: number; ids: Set<number> } | null>(null);
  const [saving, setSaving] = useState<Set<number>>(new Set());
  const [applying, setApplying] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadRole = useCallback(async (id: number, isCurrent: () => boolean = () => true) => {
    setLoadError(null);
    try {
      const [all, own] = await Promise.all([PermissionService.getAll(), RoleService.getPermissionsRoles(id)]);
      if (!isCurrent()) return;
      setPermissions(all);
      setAssigned({ roleId: id, ids: new Set(own.map((permission) => permission.id)) });
    } catch (err) {
      console.error('Error al obtener permisos del rol:', err);
      if (isCurrent()) setLoadError(getMessage(err));
    }
  }, []);

  useEffect(() => {
    if (roleId === null) return;
    let current = true;
    void loadRole(roleId, () => current);
    return () => { current = false; };
  }, [roleId, loadRole]);

  const mark = (id: number, permissionId: number, enabled: boolean) => setAssigned((previous) => {
    if (previous?.roleId !== id) return previous;
    const ids = new Set(previous.ids);
    if (enabled) ids.add(permissionId); else ids.delete(permissionId);
    return { roleId: id, ids };
  });

  const togglePermission = async (id: number, permissionId: number, enabled: boolean) => {
    mark(id, permissionId, enabled);
    setSaving((previous) => new Set(previous).add(permissionId));
    try {
      if (enabled) await RoleService.appendPermissionToRole(id, permissionId);
      else await RoleService.removePermissionToRole(id, permissionId);
      onPendingChange(true);
    } catch (err) {
      console.error('Error al cambiar el permiso:', err);
      mark(id, permissionId, !enabled);
      onShowAlert(getMessage(err), 'error', enabled ? 'No se pudo agregar el permiso' : 'No se pudo quitar el permiso');
    } finally {
      setSaving((previous) => new Set([...previous].filter((saved) => saved !== permissionId)));
    }
  };

  const applyChanges = async () => {
    setApplying(true);
    try {
      await PermissionService.save();
      await refreshPermissions();
      onPendingChange(false);
      onShowAlert('Los permisos ya están en uso.', 'success', 'Permisos actualizados');
    } catch (err) {
      console.error('Error al actualizar permisos:', err);
      onShowAlert(getMessage(err), 'error', 'No se pudieron actualizar los permisos');
    } finally {
      setApplying(false);
    }
  };

  const role = roles.find(({ id }) => id === roleId);
  const isAdminRole = role?.name.toLowerCase() === 'admin';

  return (
    <section className={styles.panel} aria-label="Permisos">
      <div className={styles.toolbar}>
        <div className={styles.roleField}>
          <Field label="Rol">
            {(control) => (
              <select {...control} value={roleId ?? ''} onChange={(event) => onRoleChange(Number(event.target.value))}>
                <option value="" disabled>Elegí un rol</option>
                {roles.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            )}
          </Field>
        </div>
        <div className={styles.apply} data-pending={pendingChanges}>
          <p role="status">
            {pendingChanges ? 'Guardaste cambios que todavía no se aplican.' : 'Los cambios se guardan al marcar y se usan al aplicarlos.'}
          </p>
          <Button
            variant={pendingChanges ? 'primary' : 'secondary'}
            loading={applying}
            disabled={saving.size > 0}
            onClick={() => void applyChanges()}
          >
            Aplicar cambios
          </Button>
        </div>
      </div>

      {!role ? (
        <EmptyState title="Elegí un rol para ver sus permisos" />
      ) : loadError ? (
        <ErrorState title="No se pudieron cargar los permisos." detail={loadError} onRetry={() => loadRole(role.id)} />
      ) : assigned?.roleId !== role.id ? (
        <LoadingState label="Cargando los permisos…" shape="list" />
      ) : (
        <>
          {isAdminRole && <p className={styles.note}>A este rol no se le pueden quitar permisos, para no perder el acceso a la administración.</p>}
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.permissions}`}>
              <caption className="sr-only">Permisos del rol {role.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Recurso</th>
                  {ACTIONS.map((action) => <th key={action.id} scope="col">{action.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {groupPermissions(permissions).map((row) => (
                  <tr key={row.object}>
                    <th scope="row">{row.label}</th>
                    {ACTIONS.map((action) => {
                      const permission = row.permissions.find((item) => item.action === action.id);
                      if (!permission) return <td key={action.id}><span className={styles.none} aria-label="No existe">–</span></td>;
                      const checked = assigned.ids.has(permission.id);
                      return (
                        <td key={action.id}>
                          <label className={styles.check} title={permission.description}>
                            <input
                              type="checkbox"
                              aria-label={`${row.label}, ${action.label.toLowerCase()}: ${permission.description}`}
                              checked={checked}
                              disabled={saving.has(permission.id) || (isAdminRole && checked)}
                              onChange={(event) => void togglePermission(role.id, permission.id, event.target.checked)}
                            />
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
