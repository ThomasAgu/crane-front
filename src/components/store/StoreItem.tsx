import React, { useState } from 'react';
import Link from 'next/link';
import { AppWindow, ArrowDown, ArrowUp, Download, LayoutTemplate, MoreHorizontal, Star, Trash2 } from 'lucide-react';
import type { RepositoryDto } from '@/lib/dto/RepositoryDto';
import { useUserId } from '@/hooks/useUserId';
import { usePermissions } from '@/hooks/usePermissions';
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import DeleteModal from '@/components/ui/DeleteModal';
import Menu from "@/components/ui/Menu";
import { formatDate } from "@/lib/dates";
import Technologies from './Technologies';
import styles from './StoreCard.module.css';

interface AppItemProps {
  item: RepositoryDto;
  onVote: (appId: number, type: 'up' | 'down') => void;
  onToggleFavorite: (appId: number) => void;
  onDownload: (appId: number) => Promise<void>;
  onDelete: (repositoryId: number) => Promise<void>;
}

export const AppItem: React.FC<AppItemProps> = ({ item, onVote, onToggleFavorite, onDownload, onDelete }) => {
  const userId = useUserId();
  const { roles, loading: rolesLoading } = usePermissions();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const isTemplate = item.is_template ?? false;
  const isOwner = userId !== '' && String(item.user_id) === userId;
  const isPrivileged = roles.some((role) => ['OPERATOR', 'ADMIN'].includes(role.name.trim().toUpperCase()));
  const canDelete = !rolesLoading && (isOwner || isPrivileged);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await onDownload(item.id);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className={styles.card} data-transition={`repository-${item.id}`}>
      <div className={styles.header}>
        <span className={`${styles.icon} ${isTemplate ? styles.template : ''}`} aria-hidden="true">
          {isTemplate ? <LayoutTemplate size={20} /> : <AppWindow size={20} />}
        </span>
        <div className={styles.heading}>
          <h3><Link href={`/store/${item.id}`}>{item.name}</Link></h3>
          <Badge tone={isTemplate ? "accent" : "info"}>{isTemplate ? 'Plantilla' : 'Aplicación'}</Badge>
        </div>
        {canDelete && (
          <Menu
            label={`Más acciones para ${item.name}`}
            variant="ghost"
            items={[{
              label: 'Eliminar del repositorio', icon: <Trash2 size={16} aria-hidden="true" />, danger: true, onSelect: () => setShowDeleteModal(true),
            }]}
          >
            <MoreHorizontal size={18} aria-hidden="true" />
          </Menu>
        )}
      </div>

      <Technologies services={item.services} />
      <p className={styles.description}>{item.description || 'Sin descripción'}</p>
      <p className={styles.meta}>
        {item.downloads === 1 ? '1 descarga' : `${item.downloads} descargas`}
        {' · '}
        Actualizado el {formatDate(item.updated_at ?? item.created_at)}
      </p>

      <div className={styles.footer}>
        <Button size="sm" loading={downloading} aria-label={`Descargar ${item.name}`} onClick={() => void handleDownload()}>
          {!downloading && <Download size={16} aria-hidden="true" />}
          Descargar
        </Button>
        <div className={styles.reactions}>
          <button
            type="button"
            className={styles.favorite}
            aria-pressed={item.is_favourite}
            aria-label={`Guardar ${item.name} en favoritos, ${item.favourites} en total`}
            onClick={() => onToggleFavorite(item.id)}
          >
            <Star size={17} fill={item.is_favourite ? "currentColor" : "none"} aria-hidden="true" />
            {item.favourites}
          </button>
          <div className={styles.votes} role="group" aria-label={`Votos de ${item.name}`}>
            <button type="button" aria-label="Votar a favor" aria-pressed={item.is_voted_positive} onClick={() => onVote(item.id, "up")}>
              <ArrowUp size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <span>{item.votes}</span>
            <button type="button" aria-label="Votar en contra" aria-pressed={item.is_voted_negative} onClick={() => onVote(item.id, "down")}>
              <ArrowDown size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {showDeleteModal && (
        <DeleteModal
          itemName={item.name}
          itemType="repositorio"
          deleteFunction={() => {
            setShowDeleteModal(false);
            void onDelete(item.id);
          }}
          setActive={setShowDeleteModal}
        />
      )}
    </article>
  );
};

export default AppItem;
