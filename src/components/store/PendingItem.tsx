import React, { useState } from 'react';
import { Check, X, LayoutTemplate, AppWindow, ArrowRight } from 'lucide-react';
import type { onHoldRepositoryDto } from '@/lib/dto/RepositoryDto';
import Technologies from './Technologies';
import styles from './StoreCard.module.css';
import Button from "@/components/ui/Button";
import RepositoryRejectionForm from './RepositoryRejectionForm';
import Badge, { PublicationBadge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/dates";

interface PendingItemProps {
  item: onHoldRepositoryDto;
  onApprove: (id: number) => void;
  onReject: (id: number, message: string) => Promise<void>;
  onViewDetails: (id: number) => void;
}

export const PendingItem: React.FC<PendingItemProps> = ({ item, onApprove, onReject, onViewDetails }) => {
  const [showRejectionForm, setShowRejectionForm] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const isTemplate = item.is_template ?? false;

  const handleReject = async (message: string) => {
    setRejecting(true);
    try {
      await onReject(item.id, message);
      setShowRejectionForm(false);
    } finally {
      setRejecting(false);
    }
  };
  
  return (
    <article className={`${styles.card} ${styles.pending}`} data-transition={`repository-${item.id}`}>
      <div className={styles.header}>
        <span className={`${styles.icon} ${isTemplate ? styles.template : ''}`} aria-hidden="true">
          {isTemplate ? <LayoutTemplate size={20} /> : <AppWindow size={20} />}
        </span>
        <div className={styles.heading}>
          <h3>{item.name}</h3>
          <Badge tone={isTemplate ? "accent" : "info"}>{isTemplate ? 'Plantilla' : 'Aplicación'}</Badge>
        </div>
        <PublicationBadge state="pending" />
      </div>

      <Technologies services={item.services} />
      <p className={styles.description}>{item.description || 'Sin descripción'}</p>
      <p className={styles.meta}>Propuesta el {formatDate(item.created_at)}</p>

      <div className={styles.footer}>
        <Button variant="ghost" size="sm" onClick={() => onViewDetails(item.id)}>
          Ver detalle
          <ArrowRight size={15} aria-hidden="true" />
        </Button>
        <div className={styles.actions}>
          <Button variant="dangerSubtle" size="sm" onClick={() => setShowRejectionForm(true)}>
            <X size={15} aria-hidden="true" /> Rechazar
          </Button>
          <Button size="sm" onClick={() => onApprove(item.id)}>
            <Check size={15} aria-hidden="true" /> Aprobar
          </Button>
        </div>
      </div>
      {showRejectionForm && (
        <RepositoryRejectionForm
          repositoryName={item.name}
          onSubmit={handleReject}
          onCancel={() => setShowRejectionForm(false)}
          isLoading={rejecting}
        />
      )}
    </article>
  );
};