import { useUserId } from './useUserId';
import { usePermissions } from './usePermissions';

/** Un grupo lo administran quien lo creó y los ADMIN. */
export function useCanManageGroup() {
  const userId = useUserId();
  const { roles } = usePermissions();
  const isAdmin = roles.some((role) => role.name === 'ADMIN');

  return (group: { created_by: number }) => isAdmin || String(group.created_by) === userId;
}
