'use client'

import { GroupDto } from '@/lib/dto/GroupDto';
import Link from 'next/link';
import { Trash2, Users } from 'lucide-react';
import Button from "@/components/ui/Button";
import styles from './groups.module.css';

interface GroupCardProps {
  group: GroupDto;
  canDelete: boolean;
  onDelete: (id: number) => void;
}

export default function GroupCard({ group, canDelete, onDelete }: GroupCardProps) {
  const handleDeleteClick = () => {
    onDelete(group.id);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    if (!dateString || Number.isNaN(date.getTime())) return 'Fecha no disponible';
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const totalMembers = group.user_groups?.length || 0;

  return (
    <article className={styles.groupCard}>
      <Link href={`/groups/${group.id}`} className={styles.groupCardLink}>
        <div className={styles.cardHeader}>
          <span className={styles.groupCardIcon}><Users size={19} /></span>
          <h3 className={styles.cardTitle}>{group.name}</h3>
        </div>
        <p className={styles.cardDescription}>
          {group.description || 'Sin descripción'}
        </p>

        <div className={styles.cardMeta}>
          <div className={styles.memberCount} title="Miembros del grupo">
            <Users size={14} />
            <span>{totalMembers} {totalMembers === 1 ? 'miembro' : 'miembros'}</span>
          </div>
          <span className={styles.dateCreated}>{formatDate(group.created_at)}</span>
        </div>
      </Link>
      {canDelete && (
        <Button
          variant="dangerSubtle" size="sm" iconOnly className="absolute right-4 top-4"
          onClick={handleDeleteClick}
          title="Eliminar grupo"
          aria-label={`Eliminar grupo ${group.name}`}
        >
          <Trash2 size={16} />
        </Button>
      )}
    </article>
  );
}