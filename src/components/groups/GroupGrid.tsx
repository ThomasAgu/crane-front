'use client'

import { GroupDto } from '@/lib/dto/GroupDto';
import { useUserId } from '@/hooks/useUserId';
import { Users } from 'lucide-react';
import GroupCard from './GroupCard';
import styles from './groups.module.css';

interface GroupGridProps {
  groups: GroupDto[];
  onDelete: (id: number) => void;
}

export default function GroupGrid({ groups, onDelete }: GroupGridProps) {
  const userId = useUserId();

  if (groups.length === 0) {
    return (
      <div className={styles.emptyState}>
        <span className={styles.emptyStateIcon}><Users size={24} /></span>
        <h2>Aún no hay grupos</h2>
        <p>Crea un grupo para organizar personas y colaborar en tareas.</p>
      </div>
    );
  }

  return (
    <div className={styles.groupGrid}>
      {groups.map((group) => (
        <GroupCard
          key={group.id}
          group={group}
          canDelete={String(group.created_by) === userId}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
