import { formatNumber, type ParameterDefinition } from "./scenarioParameters";
import styles from "./ScenarioPanel.module.css";

interface ScenarioParameterFieldProps {
  definition: ParameterDefinition;
  value: string;
  error?: string;
  dependencies: string[];
  disabled: boolean;
  onChange: (value: string) => void;
  onBlur: () => void;
}

export default function ScenarioParameterField({
  definition,
  value,
  error,
  dependencies,
  disabled,
  onChange,
  onBlur,
}: ScenarioParameterFieldProps) {
  const errorId = `scenario-parameter-${definition.key}-error`;
  const helperId = `scenario-parameter-${definition.key}-help`;
  if (definition.kind === "dependency") {
    return (
      <label className={styles.field}>
        <span>{definition.label}</span>
        <select
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          disabled={disabled || dependencies.length === 0}
        >
          <option value="">Selecciona un servicio</option>
          {dependencies.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        {error ? (
          <small id={errorId} className={styles.fieldError} role="alert">{error}</small>
        ) : dependencies.length === 0 ? (
          <small id={helperId}>Añade otro servicio a esta aplicación para configurar una dependencia.</small>
        ) : (
          <small id={helperId}>Selecciona un servicio distinto al servicio objetivo.</small>
        )}
      </label>
    );
  }

  return (
    <label className={styles.field}>
      <span>{definition.label}{definition.optional ? " (opcional)" : ""}</span>
      <input
        type={definition.kind === "text" ? "text" : "number"}
        id={`scenario-parameter-${definition.key}`}
        value={value}
        placeholder={definition.placeholder}
        min={definition.min}
        max={definition.max}
        step={definition.kind === "text" ? undefined : definition.step ?? 1}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : helperId}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        inputMode={definition.kind === "text" ? undefined : "decimal"}
      />
      {error ? (
        <small id={errorId} className={styles.fieldError} role="alert">{error}</small>
      ) : (
        <small id={helperId}>
          {definition.kind === "text" && definition.key === "vm_bytes"
            ? "Obligatorio: entre 1M y 512M, usando el formato nM (por ejemplo, 256M)."
            : definition.kind === "text" && definition.key === "endpoint"
              ? "Opcional. Usa una ruta relativa de la aplicación, por ejemplo /health."
              : definition.optional
                ? `Opcional. ${definition.min !== undefined && definition.max !== undefined
                  ? `Acepta valores de ${formatNumber(definition.min)} a ${formatNumber(definition.max)}${typeof definition.step === "number" ? ` en incrementos de ${formatNumber(definition.step)}` : ""}.`
                  : ""}`
                : `Obligatorio. Acepta valores de ${definition.min !== undefined ? formatNumber(definition.min) : ""} a ${definition.max !== undefined ? formatNumber(definition.max) : ""}${typeof definition.step === "number" ? ` en incrementos de ${formatNumber(definition.step)}` : ""}.`}
        </small>
      )}
    </label>
  );
}
