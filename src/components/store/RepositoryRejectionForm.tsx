'use client'

import { useState, type FormEvent } from 'react';
import Button from "@/components/ui/Button";
import Modal, { ModalActions } from "@/components/ui/Modal";
import styles from './RepositoryRejectionForm.module.css';

interface RepositoryRejectionFormProps {
  repositoryName: string;
  onSubmit: (message: string) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function RepositoryRejectionForm({
  repositoryName,
  onSubmit,
  onCancel,
  isLoading = false,
}: RepositoryRejectionFormProps) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = message.trim();
    if (!reason || submitting || isLoading) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      await onSubmit(reason);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'No se pudo enviar el rechazo. Inténtalo nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Rechazar repositorio" description={repositoryName} onClose={onCancel} busy={submitting || isLoading}>
      <form onSubmit={handleSubmit} className={styles.form}>
        <label htmlFor="rejection-reason">Motivo del rechazo</label>
        <textarea
          id="rejection-reason"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Explica qué debe corregirse antes de aprobar la publicación."
          rows={4}
          required
          minLength={1}
          maxLength={2000}
          disabled={submitting || isLoading}
        />
        {submitError && <p className={styles.error} role="alert">{submitError}</p>}
        <ModalActions>
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={submitting || isLoading}
          >
            Cancelar
          </Button>
          <Button
            variant="danger" loading={submitting || isLoading}
            type="submit"
            disabled={!message.trim()}
          >
            {submitting || isLoading ? 'Enviando...' : 'Rechazar'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
