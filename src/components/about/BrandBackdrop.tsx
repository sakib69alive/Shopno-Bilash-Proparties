import styles from "./BrandBackdrop.module.css";

export function BrandBackdrop() {
  return (
    <div aria-hidden className={styles.backdrop}>
      <div className={styles.stack}>
        <div className={styles.underlay} />
        <div className={styles.sheet}>
          <div className={styles.plan} />
        </div>
      </div>
    </div>
  );
}
