import { X } from "lucide-react";
import Badge from "@/components/ui/Badge";

interface RoleLabelProps {
  id: string;
  roleName: string;
  onRemove: (id: string) => void;
  canRemove: boolean;
}

export const RoleLabel: React.FC<RoleLabelProps> = ({ id, roleName, onRemove, canRemove }) => (
  <Badge tone="info" className="m-1">
    {roleName}
    {canRemove && (
      <button
        type="button"
        onClick={() => onRemove(id)}
        className="-mr-1 cursor-pointer rounded-full p-0.5 hover:bg-blue-200"
        aria-label={`Quitar el rol ${roleName}`}
      >
        <X size={14} aria-hidden="true" />
      </button>
    )}
  </Badge>
);
