import Field from "@/components/ui/Field";
import { formatNumber, type ParameterDefinition } from "./scenarioParameters";
import styles from "./ScenarioPanel.module.css";

interface ScenarioParameterFieldProps {
  definition: ParameterDefinition;
  value: string;
  error?: string;
  hint?: string;
  dependencies?: string[];
  onChange: (value: string) => void;
  onBlur: () => void;
}

function getHint({ kind, min, max, optional, defaultValue }: ParameterDefinition): string {
  const hint = kind === "dependency"
    ? "Se demora este servicio, no el elegido arriba."
    : kind === "text"
      ? "Una ruta de la app."
      : `De ${formatNumber(min ?? 0)} a ${formatNumber(max ?? 0)}.`;
  return optional ? `${hint} Vacío usa ${defaultValue?.replace(".", ",")}.` : hint;
}

export default function ScenarioParameterField({
  definition, value, error, hint = getHint(definition), dependencies = [], onChange, onBlur,
}: ScenarioParameterFieldProps) {
  return (
    <Field label={definition.label} id={`scenario-${definition.key}`} hint={hint} error={error}>
      {(control) => definition.kind === "dependency" ? (
        <select {...control} value={value} onBlur={onBlur} required disabled={dependencies.length === 0} onChange={(event) => onChange(event.target.value)}>
          <option value="">Elegí un servicio</option>
          {dependencies.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      ) : (
        <div className={styles.inputWithUnit}>
          <input
            {...control}
            value={value}
            onBlur={onBlur}
            type={definition.kind === "text" ? "text" : "number"}
            min={definition.min}
            max={definition.max}
            step={definition.kind === "text" ? undefined : definition.step ?? 1}
            required={!definition.optional}
            onChange={(event) => onChange(event.target.value)}
          />
          {definition.unit && <span>{definition.unit}</span>}
        </div>
      )}
    </Field>
  );
}
