'use client'

import { useEffect, useState } from 'react';
import { AlertDto, AlertCreateDto } from '@/lib/dto/AlertDto';
import { ActionDto } from '@/lib/dto/ActionDto';
import PrometheusExpressionEditor from './PrometheusExpressionEditor';
import InputText from '@/components/ui/InputText';
import { requiredValidator } from '@/lib/validators/RequiredValidator';
import { prometheusExpressionValidator } from '@/lib/validators/PrometheusExpressionValidator';
import styles from './AlertForm.module.css';
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Modal, { ModalActions } from "@/components/ui/Modal";

export interface AlertFormData {
  alert: string;
  expr: string;
  for_time: string;
  severity: string;
  summary: string;
  description: string;
  firing_action: string;
  resolved_action: string;
  overrides_global_alert: string;
}

export class AlertFormController {
  data: AlertFormData;
  errors: Record<string, string | null> = {};

  constructor(initial?: AlertFormData) {
    this.data = {
      alert: initial?.alert|| '',
      expr: initial?.expr || '',
      for_time: initial?.for_time || '5m',
      severity: initial?.severity || 'critical',
      summary: initial?.summary || '',
      description: initial?.description || '',
      firing_action: initial?.firing_action || '',
      resolved_action: initial?.resolved_action || '',
      overrides_global_alert: initial?.overrides_global_alert || '',
    };
  }

  update<K extends keyof AlertFormData>(key: K, value: AlertFormData[K]) {
    this.data = { ...this.data, [key]: value } as AlertFormData;
    this.errors[key] = null;
    return this.data;
  }

  validate(): boolean {
    this.errors = {};

    if (!this.data.alert?.trim()) {
      this.errors.alert = 'El nombre de la alerta es requerido';
    }
    if (!this.data.expr?.trim()) {
      this.errors.expr = 'La expresión es requerida';
    } else if (!prometheusExpressionValidator.isValid(this.data.expr)) {
      this.errors.expr = prometheusExpressionValidator.message;
    }
    if (!this.data.for_time?.trim()) {
      this.errors.for_time = 'El tiempo es requerido';
    }
    if (!this.data.summary?.trim()) {
      this.errors.summary = 'El resumen es requerido';
    }
    if (!this.data.firing_action?.trim()) {
      this.errors.firing_action = 'Seleccioná la acción que se ejecutará al activarse la alerta';
    }

    return Object.keys(this.errors).length === 0;
  }

  static fromAlertDto(dto: AlertDto | AlertCreateDto): AlertFormData {
    return {
      alert: dto.alert,
      expr: dto.expr,
      for_time: dto.for_time?.toString() || '5m',
      severity: dto.severity,
      summary: dto.summary,
      description: dto.description,
      firing_action: dto.firing_action,
      resolved_action: dto.resolved_action,
      overrides_global_alert: dto.overrides_global_alert || '',
    };
  }
}

interface AlertFormProps {
  initialData?: AlertDto | AlertCreateDto;
  onSubmit: (data: AlertFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  isEditing?: boolean;
  actions: ActionDto[]
  error?: string | null;
}

const SEVERITY_OPTIONS = [
  { value: 'critical', label: 'Crítica' },
  { value: 'warning', label: 'Advertencia' },
  { value: 'info', label: 'Información' },
];

const FOR_TIME_OPTIONS = [
  { value: '5s', label: '5 segundos' },
  { value: '20s', label: '20 segundos' },
  { value: '40s', label: '40 segundos' },
  { value: '1m', label: '1 minuto' },
  { value: '5m', label: '5 minutos' },
  { value: '10m', label: '10 minutos' },
  { value: '15m', label: '15 minutos' },
  { value: '30m', label: '30 minutos' },
  { value: '1h', label: '1 hora' },
];

const GLOBAL_ALERT_OVERRIDES = [
  'service_down',
  'high_load',
  'site_down',
  'site_slow',
  'high_request_count',
  'high_error_rate',
  'high_request_duration',
  'high_open_connections',
];

export default function AlertForm({
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
  isEditing = false,
  actions,
  error,
}: AlertFormProps) {
  const [formController] = useState(() => {
    const data = initialData ? AlertFormController.fromAlertDto(initialData) : undefined;
    return new AlertFormController(data);
  });

  const [state, setState] = useState<AlertFormData>(formController.data);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const availableActions = actions.filter((action) => action.name?.trim());
  const [customForTime, setCustomForTime] = useState(
    !FOR_TIME_OPTIONS.some((opt) => opt.value === formController.data.for_time)
      ? formController.data.for_time
      : ''
  );

  useEffect(() => {
    if (initialData) {
      const formData = AlertFormController.fromAlertDto(initialData);
      formController.data = formData;
      setState(formData);
    }
  }, [initialData, formController]);

  const update = <K extends keyof AlertFormData>(key: K, value: AlertFormData[K]) => {
    formController.update(key, value);
    setState({ ...formController.data });
    setErrors({ ...errors, [key]: null });
  };

  const handleForTimeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === 'custom') {
      update('for_time', customForTime || '5m');
    } else {
      update('for_time', value);
      setCustomForTime('');
    }
  };

  const handleCustomForTimeChange = (value: string) => {
    setCustomForTime(value);
    update('for_time', value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formController.validate()) {
      setErrors({ ...formController.errors });
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(formController.data);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isForTimeCustom = !FOR_TIME_OPTIONS.some((opt) => opt.value === state.for_time);

  return (
    <Modal title={isEditing ? 'Editar alerta' : 'Crear nueva alerta'} size="lg" onClose={onCancel} busy={isSubmitting || isLoading}>
      <form onSubmit={handleSubmit}>
        <div className={styles.formContent}>
          <InputText
            label="Nombre de la alerta"
            type="text"
            placeholder="ej: stop_app, high_cpu_usage"
            value={state.alert}
            setValue={(v) => update('alert', v)}
            submitValidators={[requiredValidator]}
            error={errors.alert}
          />

          <PrometheusExpressionEditor value={state.expr} onChange={(v) => update('expr', v)} error={errors.expr} />

          <div className={styles.row}>
            <Field label="Duración" hint="Cuánto tiempo debe cumplirse antes de avisar." error={isForTimeCustom ? null : errors.for_time}>
              {(control) => (
                <select {...control} value={isForTimeCustom ? 'custom' : state.for_time} onChange={handleForTimeChange}>
                  {FOR_TIME_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  <option value="custom">Personalizada</option>
                </select>
              )}
            </Field>
            {isForTimeCustom && (
              <InputText
                label="Duración personalizada"
                type="text"
                placeholder="ej: 2m, 30s, 1h"
                value={customForTime}
                setValue={handleCustomForTimeChange}
                error={errors.for_time}
              />
            )}
            <Field label="Severidad">
              {(control) => (
                <select {...control} value={state.severity} onChange={(e) => update('severity', e.target.value)}>
                  {SEVERITY_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
              )}
            </Field>
          </div>

          <InputText
            label="Resumen"
            type="text"
            placeholder="ej: La aplicación no está disponible"
            value={state.summary}
            setValue={(v) => update('summary', v)}
            submitValidators={[requiredValidator]}
            error={errors.summary}
          />

          <Field label="Descripción" hint={`Opcional. ${state.description.length}/500`}>
            {(control) => (
              <textarea
                {...control}
                value={state.description}
                onChange={(e) => update('description', e.target.value)}
                rows={3}
                maxLength={500}
              />
            )}
          </Field>

          <Field label="Reemplazar alerta global" hint="La alerta global que esta regla reemplaza, si corresponde.">
            {(control) => (
              <select {...control} value={state.overrides_global_alert} onChange={(e) => update('overrides_global_alert', e.target.value)}>
                <option value="">Ninguna</option>
                {GLOBAL_ALERT_OVERRIDES.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            )}
          </Field>

          <Field label="Acción al activarse" error={errors.firing_action}>
            {(control) => (
              <select {...control} value={state.firing_action} onChange={(e) => update('firing_action', e.target.value)}>
                <option value="">Seleccioná una acción</option>
                {availableActions.map((action) => <option key={action.name} value={action.name}>{action.description}</option>)}
              </select>
            )}
          </Field>

          <Field label="Acción al resolverse">
            {(control) => (
              <select {...control} value={state.resolved_action === 'do_nothing' ? '' : state.resolved_action} onChange={(e) => update('resolved_action', e.target.value)}>
                <option value="">Ninguna</option>
                {availableActions.filter((action) => action.name !== 'do_nothing').map((action) => <option key={action.name} value={action.name}>{action.description}</option>)}
              </select>
            )}
          </Field>
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <ModalActions>
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            loading={isSubmitting || isLoading}
            type="submit"
          >
            {isSubmitting || isLoading ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
