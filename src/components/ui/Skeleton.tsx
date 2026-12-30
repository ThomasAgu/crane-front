import styles from "./Skeleton.module.css";

export type SkeletonShape = "cards" | "list" | "page" | "detail";

const times = (count: number) => Array.from({ length: count }, (_, index) => index);

const Cards = () => (
  <div className={styles.cards}>
    {times(6).map((index) => (
      <div key={index} className={styles.card}>
        <div className={styles.row}><i className={styles.icon} /><i className={styles.title} /></div>
        <i /><i className={styles.short} />
        <i className={styles.button} />
      </div>
    ))}
  </div>
);

const List = () => (
  <div className={styles.list}>
    {times(6).map((index) => (
      <div key={index} className={styles.row}><i className={styles.icon} /><i className={styles.title} /><i className={styles.button} /></div>
    ))}
  </div>
);

const Heading = () => <div className={styles.heading}><i className={styles.short} /><i className={styles.big} /></div>;

/** Silueta de lo que se está cargando, para que la página no salte al llegar los datos. */
export default function Skeleton({ shape }: { shape: SkeletonShape }) {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {shape === "cards" && <Cards />}
      {shape === "list" && <List />}
      {shape === "page" && <div className={styles.page}><Heading /><Cards /></div>}
      {shape === "detail" && (
        <div className={styles.page}>
          <div className={styles.card}><Heading /><i /><i className={styles.short} /></div>
          <List />
        </div>
      )}
    </div>
  );
}
