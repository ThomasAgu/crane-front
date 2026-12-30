import React, { useState } from 'react';
import { Check, X, Calendar, LayoutTemplate, AppWindow, ArrowRight, Clock3 } from 'lucide-react';
import type { onHoldRepositoryDto } from '@/lib/dto/RepositoryDto';
import styles from './store.module.css';
import Button from "@/components/ui/Button";
import RepositoryRejectionForm from './RepositoryRejectionForm';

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
  
  const formatDate = (d?: string | Date) => 
    d ? new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '---';

  return (
    <div className={`${styles.modernCard} ${styles.cardPendingBorder}`}>
      <div className={styles.cardBody}>
        <div className={styles.pendingCardHeader}>
          <div className={styles.pendingCardHeading}>
            <p className={styles.pendingCardEyebrow}>Solicitud de publicación</p>
            <h3 className={styles.cardTitle}>{item.name}</h3>
          </div>
          <span className={styles.pendingStatusBadge}>
            <Clock3 size={13} />
            Pendiente
          </span>
        </div>

        <p className={styles.cardDescription}>{item.description}</p>

        <div className={styles.pendingMetadata}>
          <span className={styles.metadataItem}>
            <Calendar size={14} />
            <span>Propuesto el {formatDate(item.created_at)}</span>
          </span>
          <span className={`${styles.pendingTypeBadge} ${isTemplate ? styles.pendingTemplate : styles.pendingApp}`}>
            {isTemplate ? <LayoutTemplate size={14} /> : <AppWindow size={14} />}
            {isTemplate ? 'Plantilla' : 'Aplicación'}
          </span>
        </div>
      </div>

      <div className={styles.modernFooterPending}>
        <Button variant="ghost" size="sm" className={styles.detailsButton} onClick={() => onViewDetails(item.id)}>
          <span>Ver detalle</span>
          <ArrowRight size={15} />
        </Button>
        <div className={styles.pendingActions}>
          <Button variant="dangerSubtle" size="sm" className="flex-1" onClick={() => setShowRejectionForm(true)}>
            <X size={15} /> Rechazar
          </Button>
          <Button size="sm" className="flex-1" onClick={() => onApprove(item.id)}>
            <Check size={15} /> Aprobar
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
    </div>
  );
};