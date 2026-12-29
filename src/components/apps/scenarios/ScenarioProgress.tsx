import type { Ref } from "react";
import { LoaderCircle } from "lucide-react";
import { getActiveSeconds, waitsForAlerts } from "./scenarioCatalog";
import styles from "./ScenarioPanel.module.css";

interface ScenarioProgressProps {
  functionName: string;
  duration: number;
  elapsedSeconds: number;
  summary: string;
  headingRef: Ref<HTMLHeadingElement>;
}

export default function ScenarioProgress({ functionName, duration, elapsedSeconds, summary, headingRef }: ScenarioProgressProps) {
  const activeSeconds = getActiveSeconds(functionName, duration);
  const finishing = elapsedSeconds >= activeSeconds;
  const percentage = Math.round((elapsedSeconds / activeSeconds) * 100);
  const phase = !finishing
    ? "Ejecutando la prueba…"
    : waitsForAlerts(functionName)
      ? "Terminando y esperando alertas. Puede tardar un minuto más."
      : "Terminando y armando el reporte…";

  return (
    <section className={styles.progress}>
      <h2 ref={headingRef} tabIndex={-1}><LoaderCircle className={styles.spinner} size={22} aria-hidden="true" />{summary}</h2>
      <div className={styles.progressPhase}>
        <p role="status">{phase}</p>
        <span className={styles.timer}>{finishing ? `${elapsedSeconds} s` : `${elapsedSeconds} de ${activeSeconds} s`}</span>
      </div>
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label="Avance del escenario"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={finishing ? undefined : percentage}
      >
        <span className={finishing ? styles.indeterminate : undefined} style={finishing ? undefined : { width: `${percentage}%` }} />
      </div>
      <p className={styles.hint}>Quedate en esta pestaña: si salís, la prueba sigue pero el reporte se pierde.</p>
    </section>
  );
}
