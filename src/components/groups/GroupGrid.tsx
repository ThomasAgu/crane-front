'use client'

import { GroupDto } from '@/lib/dto/GroupDto';
import { useCanManageGroup } from '@/hooks/useCanManageGroup';
import { Users } from 'lucide-react';
import GroupCard from './GroupCard';
import { EmptyState } from "@/components/ui/ScreenState";
import styles from './groups.module.css';

interface GroupGridProps {
  groups: GroupDto[];
  canCreate: boolean;
  onDelete: (id: number) => void;
}

export default function GroupGrid({ groups, canCreate, onDelete }: GroupGridProps) {
  const canManageGroup = useCanManageGroup();

  if (groups.length === 0) {
    return <EmptyState icon={<Users size={24} />} title="Aún no hay grupos" description={canCreate ? "Creá un grupo para organizar personas y colaborar en tareas." : "Los grupos aparecen acá cuando te agregan a uno."} />;
  }

  return (
    <div className={`${styles.groupGrid} enter`}>
      {groups.map((group) => (
        <GroupCard
          key={group.id}
          group={group}
          canDelete={canManageGroup(group)}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
