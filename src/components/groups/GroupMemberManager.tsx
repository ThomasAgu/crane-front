'use client'

import Link from 'next/link';
import { useState } from 'react';
import { UserDataDto } from '@/lib/dto/UserDto';
import { Plus, Trash2 } from 'lucide-react';
import DeleteModal from '@/components/ui/DeleteModal';
import styles from './GroupMemberManager.module.css';
import Button from "@/components/ui/Button";
import { controlClass } from "@/components/ui/Field";
import { RequirePermission } from '@/components/layout/RequirePermission';

interface GroupMemberManagerProps {
  groupId: number;
  canManage: boolean;
  groupMembers: UserDataDto[];
  allUsers: UserDataDto[];
  onAddMember: (userId: number, groupId: number) => Promise<void>;
  onRemoveMember: (userId: number, groupId: number) => Promise<void>;
  isLoading?: boolean;
}

export default function GroupMemberManager({
  groupId,
  canManage,
  groupMembers,
  allUsers,
  onAddMember,
  onRemoveMember,
  isLoading = false,
}: GroupMemberManagerProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedMemberToDelete, setSelectedMemberToDelete] = useState<UserDataDto | null>(null);
  const isBusy = loading || isLoading;

  // Get users available to add (not already in group)
  const availableUsers = allUsers.filter(
    user => !groupMembers.some(member => member.id === user.id)
  );

  const handleAddMember = async () => {
    if (!selectedUserId) return;

    setLoading(true);
    setError(null);
    try {
      await onAddMember(parseInt(selectedUserId), groupId);
      setSelectedUserId('');
    } catch (err) {
      setError('Error al agregar miembro');
      console.error('Error adding member:', err);
    } finally {
      setLoading(false);
    }
  };

  const openDeleteModal = (member: UserDataDto) => {
    setSelectedMemberToDelete(member);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedMemberToDelete) return;

    setLoading(true);
    setError(null);
    try {
      await onRemoveMember(selectedMemberToDelete.id, groupId);
      setShowDeleteModal(false);
      setSelectedMemberToDelete(null);
    } catch (err) {
      setError('Error al eliminar miembro');
      console.error('Error removing member:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.memberManagerSection}>
      <div className={styles.memberHeader}>
        <div>
          <h3>Miembros</h3>
          <p>Personas que forman parte de este grupo</p>
        </div>
        <span className={styles.memberCountBadge}>{groupMembers.length}</span>
      </div>
      {error && <div className={styles.errorMessage} role="alert">{error}</div>}

      {canManage && (
        <RequirePermission object="GROUPS" action="POST">
          <div className={styles.addMemberForm}>
            <select
              aria-label="Selecciona un usuario para agregar al grupo"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              disabled={isBusy || availableUsers.length === 0}
              className={controlClass}
            >
              <option value="">
                {availableUsers.length === 0
                  ? 'No hay usuarios disponibles'
                  : 'Selecciona un usuario para agregar'}
              </option>
              {availableUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.email}
                </option>
              ))}
            </select>
            <Button
                onClick={handleAddMember}
                disabled={!selectedUserId || isBusy}
            >
              <Plus size={18} />
              Agregar
            </Button>
          </div>
        </RequirePermission>
      )}
      <div className={styles.membersList}>
        {groupMembers.length === 0 ? (
          <p className={styles.emptyMembers}>Este grupo no tiene miembros aún</p>
        ) : (
          <ul>
            {groupMembers.map((member) => {
              const initial = member.full_name?.trim().charAt(0) || member.email?.charAt(0) || 'U';
              
              return (
                <li key={member.id} className={styles.memberItem}>
                  <div className={styles.memberInfoWrapper}>
                    <div className={styles.avatarFallback} aria-hidden="true">{initial}</div>
                    <div className={styles.memberIdentity}>
                      {member.full_name && <span className={styles.memberName}>{member.full_name}</span>}
                      <Link href={`/profile/${member.id}`} className={styles.memberEmail}>
                        {member.email}
                      </Link>
                    </div>
                  </div>
                  {canManage && (
                    <RequirePermission object="GROUPS" action="DELETE">
                      <Button
                      variant="dangerSubtle" size="sm" iconOnly
                      onClick={() => openDeleteModal(member)}
                      disabled={isBusy}
                      title="Eliminar miembro"
                      aria-label={`Eliminar a ${member.full_name || member.email} del grupo`}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </RequirePermission>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {showDeleteModal && selectedMemberToDelete && (
        <DeleteModal
          itemName={selectedMemberToDelete.email}
          itemType="miembros del grupo"
          deleteFunction={handleConfirmDelete}
          setActive={setShowDeleteModal}
        />
      )}
    </div>
  );
}
