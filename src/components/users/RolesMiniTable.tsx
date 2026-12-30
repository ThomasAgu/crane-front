import { RolesDto } from "@/lib/dto/RolesDto";
import Button from "@/components/ui/Button";
import styles from "./users.module.css";

interface RolesMiniTableProps {
  roles: RolesDto[];
  onDelete: (id: number) => void;
  canDelete: (id: number) => boolean;
}

export const RolesMiniTable: React.FC<RolesMiniTableProps> = ({ roles, onDelete, canDelete }) => {
  return (
    <table className={styles.roleTable}>
      <thead>
        <tr>
          <th className={styles.roleTableHead}>Nombre</th>
          <th className={`${styles.roleTableHead} ${styles.roleTableAction}`}>Acciones</th>
        </tr>
      </thead>
      <tbody>
        {roles.map((role) => (
          <tr key={role.id} className={styles.roleRow}>
            <td className={`${styles.roleTableCell} ${styles.roleName}`}>{role.name}</td>
            <td className={`${styles.roleTableCell} ${styles.roleTableAction}`}>
              <Button
                variant="dangerSubtle" size="sm"
                onClick={() => onDelete(role.id)}
                disabled={!canDelete(role.id)}
              >
                {canDelete(role.id) ? "Eliminar" : role.built_in ? "Del sistema" : "En uso"}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};