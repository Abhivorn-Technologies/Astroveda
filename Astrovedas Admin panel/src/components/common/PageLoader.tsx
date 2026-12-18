import styles from './PageLoader.module.css';

export function PageLoader() {
  return (
    <div className={styles.wrap} role="status" aria-live="polite" aria-label="Loading">
      <div className={styles.header} aria-hidden="true">
        <div className={styles.headerText}>
          <div className={`${styles.shimmer} ${styles.title}`} />
          <div className={`${styles.shimmer} ${styles.subtitle}`} />
        </div>
        <div className={`${styles.shimmer} ${styles.btn}`} />
      </div>

      <div className={styles.kpiGrid} aria-hidden="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={styles.kpiCard}>
            <div className={`${styles.shimmer} ${styles.kpiLabel}`} />
            <div className={`${styles.shimmer} ${styles.kpiValue}`} />
            <div className={`${styles.shimmer} ${styles.kpiHint}`} />
          </div>
        ))}
      </div>

      <div className={styles.card} aria-hidden="true">
        <div className={`${styles.shimmer} ${styles.cardTitle}`} />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className={styles.row}>
            <div className={`${styles.shimmer} ${styles.cell}`} />
            <div className={`${styles.shimmer} ${styles.cellShort}`} />
            <div className={`${styles.shimmer} ${styles.cellShort}`} />
            <div className={`${styles.shimmer} ${styles.cellShort}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
