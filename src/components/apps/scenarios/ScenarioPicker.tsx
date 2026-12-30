import { useState } from "react";
import type { ScenarioCategory, ScenarioDto } from "@/lib/dto/ScenarioDto";
import { CATEGORY_LABELS, getScenarioLabel } from "./scenarioCatalog";
import styles from "./ScenarioPanel.module.css";

interface ScenarioPickerProps {
  scenarios: ScenarioDto[];
  selectedId?: number;
  onSelect: (scenario: ScenarioDto) => void;
}

const FILTERS: Array<ScenarioCategory | "all"> = ["all", "chaos", "stress"];

export default function ScenarioPicker({ scenarios, selectedId, onSelect }: ScenarioPickerProps) {
  const [filter, setFilter] = useState<ScenarioCategory | "all">("all");
  const filtered = (category: ScenarioCategory | "all") =>
    category === "all" ? scenarios : scenarios.filter((scenario) => scenario.category === category);

  return (
    <fieldset className={styles.step}>
      <legend className={styles.stepTitle}>1. Elegí un escenario</legend>
      <div className={styles.filters} role="group" aria-label="Filtrar por tipo">
        {FILTERS.map((category) => (
          <button key={category} type="button" aria-pressed={filter === category} onClick={() => setFilter(category)}>
            {category === "all" ? "Todos" : CATEGORY_LABELS[category]} <span>{filtered(category).length}</span>
          </button>
        ))}
      </div>
      <div className={styles.cards}>
        {filtered(filter).map((scenario) => {
          const label = getScenarioLabel(scenario);
          return (
            <label key={scenario.id} className={styles.card}>
              <input
                type="radio"
                name="scenario"
                aria-label={label}
                aria-describedby={`scenario-${scenario.id}-description`}
                checked={scenario.id === selectedId}
                onChange={() => onSelect(scenario)}
              />
              <span className={styles.cardTitle}>
                {label}
                <span className={styles.tag}>{CATEGORY_LABELS[scenario.category]}</span>
              </span>
              {label !== scenario.name && <span className={styles.originalName} lang="en">{scenario.name}</span>}
              <span className={styles.cardDescription} id={`scenario-${scenario.id}-description`}>{scenario.description}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
