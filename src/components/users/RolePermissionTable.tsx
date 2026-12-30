'use client';

import { useState } from 'react';
import { RolesDto } from '@/lib/dto/RolesDto';
import { PermissionDto } from '@/lib/dto/PermissionDto';
import { RoleService } from '@/lib/api/roleService';
import { PermissionService } from '@/lib/api/permissionService';
import { PlusIcon, TrashIcon } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { CustomSelect } from './CustomSelect';
import Button from "@/components/ui/Button";
import type { AlertSeverity } from "@/components/ui/AlertSnackbar";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/ScreenState";
import styles from './users.module.css';

interface Props {
  roles: RolesDto[];
  onShowAlert: (message: string, severity: AlertSeverity, title?: string) => void;
}

export const RolePermissionsTable = ({ roles, onShowAlert }: Props) => {
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const { refreshPermissions } = usePermissions();
  const [allPermissions, setAllPermissions] = useState<PermissionDto[]>([]);
  const [rolePermissions, setRolePermissions] = useState<PermissionDto[]>([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchRolePermissions = async (roleId: number) => {
    setRolePermissions(await RoleService.getPermissionsRoles(roleId));
  };

  const loadRole = async (roleId: number) => {
    setLoadingPermissions(true);
    setLoadError(null);
    try {
      setAllPermissions(await PermissionService.getAll());
      await fetchRolePermissions(roleId);
    } catch (err) {
      console.error('Error al obtener permisos del rol:', err);
      setLoadError(err instanceof Error ? err.message : 'Error desconocido.');
    } finally {
      setLoadingPermissions(false);
    }
  };

  const handleSelectRole = (roleId: number) => {
    setSelectedRoleId(roleId);
    setRolePermissions([]);
    void loadRole(roleId);
  };

  const addPermission = async (permissionId: number) => {
    if (!selectedRoleId) return;

    try {
      await RoleService.appendPermissionToRole(selectedRoleId, permissionId);
      await fetchRolePermissions(selectedRoleId);
    } catch (err) {
      console.error('Error al agregar permiso:', err);
      onShowAlert(err instanceof Error ? err.message : 'Intentalo de nuevo.', 'error', 'No se pudo agregar el permiso');
    }
  };

  const removePermission = async (permissionId: number) => {
    if (!selectedRoleId || isAdminRole) return;

    try {
      await RoleService.removePermissionToRole(selectedRoleId, permissionId);
      await fetchRolePermissions(selectedRoleId);
    } catch (err) {
      console.error('Error al quitar permiso:', err);
      onShowAlert(err instanceof Error ? err.message : 'Intentalo de nuevo.', 'error', 'No se pudo quitar el permiso');
    }
  };

  const handleClickActualizarPermisos = async () => {
    try {
      await PermissionService.save();
      await refreshPermissions();
      onShowAlert('Los permisos ya están en uso.', 'success', 'Permisos actualizados');
    } catch (err) {
      console.error('Error al actualizar permisos:', err);
      onShowAlert(err instanceof Error ? err.message : 'Intentalo de nuevo.', 'error', 'No se pudieron actualizar los permisos');
    }
  };

  const unassignedPermissions = allPermissions.filter(
    (p) => !rolePermissions.some((rp) => rp.id === p.id)
  );
  const isAdminRole = roles.find((role) => role.id === selectedRoleId)?.name.toLowerCase() === 'admin';

  return (
    <div className={styles.permissionsCard}>
      <div className={styles.permissionsHeader}>
        <h2 className={styles.panelTitle}>Permisos</h2>
        <CustomSelect
          options={roles.map((r) => ({ value: r.id, label: r.name }))}
          value={selectedRoleId ?? ''}
          onChange={(roleId) => handleSelectRole(roleId)}
          placeholder="Seleccioná un rol para editar"
          emptyText="No hay roles disponibles"
          triggerClassName={styles.permissionsSelect}
          menuClassName={styles.permissionsMenu}
        />
      </div>

      {!selectedRoleId ? (
        <EmptyState title="Seleccioná un rol para gestionar sus permisos" />
      ) : loadError ? (
        <ErrorState title="No se pudieron cargar los permisos." detail={loadError} onRetry={() => loadRole(selectedRoleId)} />
      ) : loadingPermissions && rolePermissions.length === 0 ? (
        <LoadingState label="Cargando los permisos…" />
      ) : (
        <div className={styles.permissionsGrid}>
          <div className={styles.permissionsColumn}>
            <h3 className={styles.permissionsColumnTitle}>Disponibles</h3>
            <div className={styles.permissionList}>
              {unassignedPermissions.map((perm) => (
                <div key={perm.id} className={styles.permissionItem}>
                  <span className={styles.permissionText}>
                    {perm.object} <b className={styles.permissionMeta}>({perm.action})</b> | <i>{perm.description}</i>
                  </span>
                  <Button
                    variant="secondary" size="sm" iconOnly
                    onClick={() => addPermission(perm.id)}
                    aria-label="Agregar permiso"
                  >
                    <PlusIcon size={18} />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.permissionsColumn}>
            <h3 className={`${styles.permissionsColumnTitle} ${styles.permissionsColumnTitleAssigned}`}>Asignados</h3>
            <div className={styles.permissionListAssigned}>
              {rolePermissions.map((perm) => (
                <div key={perm.id} className={styles.permissionItem}>
                  <span className={styles.permissionText}>
                    {perm.object} <b className={styles.permissionMeta}>({perm.action})</b> | <i>{perm.description}</i>
                  </span>
                  <Button
                    variant="dangerSubtle" size="sm" iconOnly
                    onClick={() => removePermission(perm.id)}
                    disabled={isAdminRole}
                    aria-label="Quitar permiso"
                  >
                    <TrashIcon size={18} />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <Button
            className="self-end"
            onClick={handleClickActualizarPermisos}
          >
            Actualizar
          </Button>
        </div>
      )}

    </div>
  );
};
