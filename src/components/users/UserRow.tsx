import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import Menu from "@/components/ui/Menu";
import { UserDataDto } from "@/lib/dto/UserDto";
import { RoleLabel } from "./RoleLabel";
import { RoleService } from "@/lib/api/roleService";
import { RolesDto } from "@/lib/dto/RolesDto";
import { UserService } from "@/lib/api/userService";
import type { AlertSeverity } from "@/components/ui/AlertSnackbar";
import styles from "./users.module.css";

interface UserRowProps {
  user: UserDataDto;
  onUserUpdated: () => void;
  roles: RolesDto[];
  onShowAlert: (message: string, severity: AlertSeverity, title?: string) => void;
}

export const UserRow: React.FC<UserRowProps> = ({ user, onUserUpdated, roles, onShowAlert }) => {
  const [saving, setSaving] = useState(false);

  const handleRemoveRole = async (roleId: string) => {
    try {
      await RoleService.removeToUser(Number(user.id), Number(roleId));
      onUserUpdated();
      const removedRoleName = roles.find((role) => role.id === Number(roleId))?.name ?? "Rol";
      onShowAlert(`Se eliminó el rol "${removedRoleName}" del usuario.`, "info", "Rol quitado");
    } catch (err) {
      console.error("❌ Error al eliminar rol del usuario:", err);
      onShowAlert("No se pudo eliminar el rol del usuario.", "error", "Error");
    }
  };

  const handleAddRole = async (roleId: string) => {
    try {
      await RoleService.appendToUser(Number(user.id), Number(roleId));
      onUserUpdated();
      const addedRoleName = roles.find((role) => role.id === Number(roleId))?.name ?? "Rol";
      onShowAlert(`Se asignó el rol "${addedRoleName}" al usuario.`, "success", "Rol asignado");
    } catch (err) {
      console.error("❌ Error al agregar rol al usuario:", err);
      onShowAlert("No se pudo asignar el rol al usuario.", "error", "Error");
    }
  };

  const handleDisableUser = async () => {
    try {
      await UserService.disable(Number(user.id));
      onUserUpdated();
      onShowAlert("El usuario quedó deshabilitado.", "info", "Usuario deshabilitado");
    } catch (err) {
      console.error("❌ Error al deshabilitar usuario:", err);
      onShowAlert("No se pudo deshabilitar el usuario.", "error", "Error");
    }
  };

  const handleEnableUser = async () => {
    try {
      await UserService.enable(Number(user.id));
      onUserUpdated();
      onShowAlert("El usuario quedó habilitado.", "success", "Usuario habilitado");
    } catch (err) {
      console.error("❌ Error al habilitar usuario:", err);
      onShowAlert("No se pudo habilitar el usuario.", "error", "Error");
    }
  };

  const toggleAccount = async () => {
    setSaving(true);
    await (user.is_active ? handleDisableUser() : handleEnableUser());
    setSaving(false);
  };

  const name = user.full_name || user.email;
  const availableRoles = roles.filter((role) => !user.roles.some((userRole) => userRole.id === role.id));

  return (
    <tr className={user.is_active ? undefined : styles.inactive}>
      <td>
        <div className={styles.user}>
          <span className={styles.avatar} aria-hidden="true">{name.charAt(0)}</span>
          <div className={styles.identity}>
            <Link href={`/profile/${user.id}`}>{name}</Link>
            <span>{user.email}</span>
          </div>
        </div>
      </td>
      <td>
        <div className={styles.userRoles}>
          {user.roles.map((role) => (
            <RoleLabel
              key={role.id}
              id={role.id.toString()}
              roleName={role.name}
              onRemove={handleRemoveRole}
              canRemove={user.roles.length > 1}
            />
          ))}
          {availableRoles.length > 0 && (
            <Menu
              label={`Agregar un rol a ${name}`}
              variant="ghost"
              items={availableRoles.map((role) => ({ label: role.name, onSelect: () => void handleAddRole(role.id.toString()) }))}
            >
              <Plus size={16} aria-hidden="true" />
            </Menu>
          )}
        </div>
      </td>
      <td>
        <label className={styles.account}>
          <input
            type="checkbox"
            role="switch"
            className={styles.switch}
            aria-label={`Cuenta de ${name} activa`}
            checked={user.is_active}
            disabled={saving}
            onChange={() => void toggleAccount()}
          />
          <span>{user.is_active ? "Activa" : "Inactiva"}</span>
        </label>
      </td>
    </tr>
  );
};
