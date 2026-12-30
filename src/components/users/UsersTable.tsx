import { useState } from "react";
import { Search } from "lucide-react";
import { UserRow } from "./UserRow";
import { RolesDto } from "@/lib/dto/RolesDto";
import { UserDataDto } from "@/lib/dto/UserDto";
import type { AlertSeverity } from "@/components/ui/AlertSnackbar";
import Button from "@/components/ui/Button";
import { controlClass } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/ScreenState";
import styles from "./users.module.css";

interface UserTableProps {
  users: UserDataDto[];
  roles: RolesDto[];
  fetchUsers: () => void;
  onShowAlert: (message: string, severity: AlertSeverity, title?: string) => void;
}

export const UserTable: React.FC<UserTableProps> = ({ users, roles, fetchUsers, onShowAlert }) => {
  const [search, setSearch] = useState("");
  const [roleId, setRoleId] = useState("");
  const query = search.trim().toLowerCase();
  const visibleUsers = users.filter((user) =>
    (!roleId || user.roles.some((role) => String(role.id) === roleId))
    && [user.full_name, user.email].some((text) => text?.toLowerCase().includes(query))
  );

  return (
    <section className={styles.panel} aria-label="Usuarios">
      <div className={styles.toolbar}>
        <div className={styles.search}>
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            className={controlClass}
            aria-label="Buscar usuarios"
            placeholder="Buscar por nombre o email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select className={controlClass} aria-label="Filtrar por rol" value={roleId} onChange={(event) => setRoleId(event.target.value)}>
          <option value="">Todos los roles</option>
          {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
        </select>
      </div>

      {visibleUsers.length === 0 ? (
        <EmptyState title="Ningún usuario coincide con la búsqueda">
          <Button variant="secondary" size="sm" onClick={() => { setSearch(""); setRoleId(""); }}>Quitar los filtros</Button>
        </EmptyState>
      ) : (
        <table className={`${styles.table} ${styles.users}`}>
          <thead>
            <tr>
              <th scope="col">Usuario</th>
              <th scope="col">Roles</th>
              <th scope="col">Cuenta</th>
            </tr>
          </thead>
          <tbody>
            {visibleUsers.map((user) => (
              <UserRow key={user.id} user={user} onUserUpdated={fetchUsers} roles={roles} onShowAlert={onShowAlert} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
};
