import styles from "./StoreCard.module.css";

const VISIBLE = 4;

/** Imágenes de Docker que usa una publicación. La API las manda separadas por comas. */
export default function Technologies({ services }: { services?: string }) {
  const names = [...new Set((services ?? "").split(",").map((name) => name.trim()).filter(Boolean))];
  if (names.length === 0) return <p className={styles.meta}>Sin servicios configurados</p>;

  return (
    <ul className={styles.technologies} aria-label="Tecnologías">
      {names.slice(0, VISIBLE).map((name) => <li key={name}>{name}</li>)}
      {names.length > VISIBLE && <li title={names.slice(VISIBLE).join(", ")}>+{names.length - VISIBLE}</li>}
    </ul>
  );
}
