'use client'

import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import Button from '@/components/ui/Button';
import Field from '@/components/ui/Field';
import { prometheusExpressionValidator } from '@/lib/validators/PrometheusExpressionValidator';
import styles from './PrometheusExpressionEditor.module.css';

interface PrometheusExpressionEditorProps {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
}

const METRIC_EXAMPLES = [
  { label: 'Uso de CPU del contenedor', expr: 'container_cpu_usage_seconds_total > 0.8' },
  { label: 'Uso de memoria del contenedor', expr: 'container_memory_usage_bytes > 1073741824' },
  { label: 'Aplicación caída', expr: 'up == 0' },
  { label: 'Tasa de errores HTTP', expr: 'rate(http_requests_total{status=~"5.."}[5m]) > 0.05' },
  { label: 'Tiempo de respuesta', expr: 'http_request_duration_seconds > 2' },
];

export default function PrometheusExpressionEditor({ value, onChange, error }: PrometheusExpressionEditorProps) {
  const [showHelp, setShowHelp] = useState(false);
  const written = Boolean(value?.trim());
  const valid = prometheusExpressionValidator.isValid(value);

  return (
    <div>
      <Field
        label="Expresión Prometheus (PromQL)"
        required
        error={error ?? (written && !valid ? prometheusExpressionValidator.message : null)}
        hint={written ? 'La sintaxis parece correcta. El servidor la vuelve a revisar al guardar.' : undefined}
        action={(
          <Button variant="ghost" size="sm" aria-expanded={showHelp} onClick={() => setShowHelp(!showHelp)}>
            <CircleHelp size={16} aria-hidden="true" />
            Ejemplos
          </Button>
        )}
      >
        {({ className, ...control }) => (
          <textarea
            {...control}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="ej: up == 0 o rate(requests_total[5m]) > 100"
            className={`${className} ${styles.editor}`}
            rows={3}
            spellCheck={false}
          />
        )}
      </Field>

      {showHelp && (
        <div className={styles.helpPanel}>
          <p>Elige un ejemplo para usarlo como punto de partida:</p>
          <ul>
            {METRIC_EXAMPLES.map((example) => (
              <li key={example.expr}>
                <button type="button" onClick={() => onChange(example.expr)}>
                  <span>{example.label}</span>
                  <code>{example.expr}</code>
                </button>
              </li>
            ))}
          </ul>
          <p>
            Puedes combinar comparaciones (<code>==</code>, <code>&gt;</code>), funciones (<code>rate()</code>, <code>sum()</code>),
            rangos (<code>[5m]</code>) y filtros (<code>{'{job="web"}'}</code>).
          </p>
        </div>
      )}
    </div>
  );
}
