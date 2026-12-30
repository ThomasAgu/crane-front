'use client'

import { useState } from 'react';
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import InputText from "@/components/ui/InputText";
import { requiredValidator } from "@/lib/validators/RequiredValidator";
import Modal, { ModalActions } from "@/components/ui/Modal";

export interface RepositoryFormData {
  name: string;
  description: string;
}

export class RepositoryFormController {
  data: RepositoryFormData;
  errors: Record<string, string | null> = {};

  constructor(initial?: Partial<RepositoryFormData>) {
    this.data = {
      name: initial?.name || '',
      description: initial?.description || '',
    };
  }

  update<K extends keyof RepositoryFormData>(key: K, value: RepositoryFormData[K]) {
    this.data = { ...this.data, [key]: value };
    this.errors[key] = null;
    return this.data;
  }

  validate(): boolean {
    this.errors = {};

    if (!this.data.name?.trim()) {
      this.errors.name = 'El nombre del repositorio es requerido';
    }

    if (!this.data.description?.trim()) {
      this.errors.description = 'La descripción es requerida';
    }

    return Object.keys(this.errors).length === 0;
  }
}

interface RepositoryFormProps {
  initialData?: Partial<RepositoryFormData>;
  onSubmit: (formData: RepositoryFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  isEdit?: boolean;
}

export default function RepositoryForm({ 
  initialData, 
  onSubmit, 
  onCancel, 
  isLoading = false,
  isEdit = false,
}: RepositoryFormProps) {
  
  const [formController] = useState(() => new RepositoryFormController(initialData));
  const [state, setState] = useState<RepositoryFormData>(formController.data);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update = <K extends keyof RepositoryFormData>(key: K, value: RepositoryFormData[K]) => {
    formController.update(key, value);
    setState({ ...formController.data });
    setErrors({ ...errors, [key]: null });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formController.validate()) {
      setErrors({ ...formController.errors });
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(state);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal title={isEdit ? 'Actualizar repositorio' : 'Subir al repositorio'} onClose={onCancel} busy={isSubmitting || isLoading}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <InputText
          label="Nombre del repositorio"
          type="text"
          placeholder="Ej. mi-app-produccion"
          value={state.name}
          setValue={(value) => update('name', value)}
          submitValidators={[requiredValidator]}
          error={errors.name}
          disabled={isSubmitting || isLoading}
        />

        <Field label="Descripción" error={errors.description}>
          {(control) => (
            <textarea
              {...control}
              value={state.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Describe qué hace esta aplicación..."
              rows={4}
              disabled={isSubmitting || isLoading}
            />
          )}
        </Field>

        <p className="text-sm text-slate-600">
          Los valores de las variables de entorno no se comparten. Los comandos y scripts de arranque se
          publican tal como están: revisa que no tengan contraseñas.
        </p>

        <ModalActions>
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={isSubmitting || isLoading}
          >
            Cancelar
          </Button>
          <Button
            loading={isSubmitting || isLoading}
            type="submit"
          >
            {isSubmitting || isLoading ? 'Guardando...' : isEdit ? 'Actualizar' : 'Subir Aplicación'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}