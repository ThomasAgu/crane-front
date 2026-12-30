import { useState } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";
import type { RolesDto } from "@/lib/dto/RolesDto";
import type { UserDataDto } from "@/lib/dto/UserDto";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import DeleteModal from "@/components/ui/DeleteModal";
import { controlClass } from "@/components/ui/Field";
import styles from "./users.module.css";

interface RolesPanelProps {
  roles: RolesDto[];
  users: UserDataDto[];
  newRole: string;
  onNewRoleChange: (name: string) => void;
  onCreate: () => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  canDelete: (id: number) => boolean;
  onShowPermissions: (id: number) => void;
}

export default function RolesPanel({
  roles, users, newRole, onNewRoleChange, onCreate, onDelete, canDelete, onShowPermissions,
}: RolesPanelProps) {
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<RolesDto | null>(null);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreating(true);
    try {
      await onCreate();
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className={styles.panel} aria-label="Roles">
      <form className={styles.toolbar} onSubmit={handleCreate}>
        <input
          type="text"
          className={controlClass}
          aria-label="Nombre del nuevo rol"
          placeholder="Nombre del nuevo rol"
          value={newRole}
          onChange={(event) => onNewRoleChange(event.target.value)}
        />
        <Button type="submit" loading={creating} disabled={!newRole.trim()}>Crear rol</Button>
      </form>

      <ul className={styles.roles}>
        {roles.map((role) => {
          const total = users.filter((user) => user.roles.some(({ id }) => id === role.id)).length;
          return (
            <li key={role.id}>
              <div className={styles.roleInfo}>
                <strong>{role.name}</strong>
                {role.built_in && <Badge>Del sistema</Badge>}
                <span>{total === 1 ? "1 usuario" : `${total} usuarios`}</span>
              </div>
              <Button variant="secondary" size="sm" aria-label={`Ver permisos de ${role.name}`} onClick={() => onShowPermissions(role.id)}>
                <ShieldCheck size={16} aria-hidden="true" />
                Permisos
              </Button>
              {!role.built_in && (
                <Button
                  variant="dangerSubtle" size="sm" iconOnly
                  aria-label={`Eliminar el rol ${role.name}`}
                  title={canDelete(role.id) ? "Eliminar" : "Quitáselo a sus usuarios para poder eliminarlo"}
                  disabled={!canDelete(role.id)}
                  onClick={() => setToDelete(role)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {toDelete && (
        <DeleteModal
          itemName={toDelete.name}
          itemType="rol"
          setActive={() => setToDelete(null)}
          deleteFunction={() => {
            setToDelete(null);
            void onDelete(toDelete.id);
          }}
        />
      )}
    </section>
  );
}
