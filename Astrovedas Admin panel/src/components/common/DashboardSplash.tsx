import logoMark from '../../assets/logo-mark.png';
import styles from './DashboardSplash.module.css';

interface DashboardSplashProps {
  progress?: number;
}

/** Starfield coordinates normalized from the 1440x1024 Figma frame: [left%, top%, sizePx, opacity]. */
const STARS: ReadonlyArray<readonly [number, number, number, number]> = [
  [98.99, 45.9, 2, 0.61],
  [70.28, 56.89, 2, 0.66],
  [83.95, 53.13, 2, 0.41],
  [93.99, 20.92, 2, 0.54],
  [42.16, 8.69, 2, 0.65],
  [37.72, 39.02, 2, 0.65],
  [30.4, 2.13, 3, 0.5],
  [88.11, 5.99, 3, 0.23],
  [63.92, 19.36, 2, 0.38],
  [73.89, 24.41, 2, 0.67],
  [41.47, 0.61, 2, 0.58],
  [8.64, 29.15, 2, 0.25],
  [13.66, 11.89, 2, 0.2],
  [35.57, 16.64, 3, 0.35],
  [5.2, 20.2, 2, 0.44],
  [83.07, 60.94, 2, 0.27],
  [3.74, 5.91, 3, 0.21],
  [86.96, 16.61, 2, 0.62],
  [15.44, 51.1, 3, 0.55],
  [92.81, 56.16, 3, 0.33],
  [87.23, 42.46, 2, 0.43],
  [44.11, 6.46, 2, 0.7],
  [95.64, 0.51, 2, 0.38],
  [39.36, 49.57, 2, 0.57],
  [2.41, 23.39, 2, 0.38],
  [86.04, 54.01, 2, 0.52],
  [76.67, 62.03, 2, 0.68],
  [23.67, 53.7, 2, 0.27],
  [83.84, 32.57, 2, 0.42],
  [32.49, 31.67, 2, 0.45],
  [41.23, 49.21, 3, 0.52],
  [22.39, 32.55, 3, 0.25],
  [40.17, 54.84, 2, 0.53],
  [88.41, 34.02, 2, 0.32],
  [35.01, 5.75, 2, 0.66],
  [33.04, 11.1, 2, 0.59],
  [98.56, 32.21, 3, 0.32],
  [55.03, 48.55, 2, 0.34],
  [52.03, 20.44, 3, 0.29],
  [6.2, 61.44, 3, 0.68],
  [15.8, 40.5, 2, 0.44],
  [7.66, 36.03, 2, 0.32],
  [41.08, 20.56, 2, 0.59],
  [50.64, 5.68, 2, 0.64],
  [56.08, 8.34, 2, 0.32],
];

/** Figma: A00s Admin splash – loading */
export function DashboardSplash({ progress = 62 }: DashboardSplashProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div className={styles.splash} role="status" aria-live="polite" aria-label={`Loading your dashboard, ${clamped}%`}>
      <div className={styles.starfield} aria-hidden="true">
        {STARS.map(([left, top, size, opacity], idx) => (
          <span
            key={idx}
            className={styles.star}
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: size,
              height: size,
              opacity,
              animationDelay: `${(idx % 7) * 0.55}s`,
            }}
          />
        ))}
      </div>

      <div className={styles.orbitArea}>
        <div className={styles.orbitStage} aria-hidden="true">
          <div className={`${styles.orbit} ${styles.orbit4}`}>
            <div className={`${styles.planetAnchor} ${styles.anchorNeptune}`}>
              <div className={`${styles.planetBody} ${styles.neptune}`}>
                <span className={styles.neptuneBand} />
                <span className={styles.planetShadow} />
              </div>
            </div>
            <div className={`${styles.planetAnchor} ${styles.anchorVenus}`}>
              <div className={`${styles.planetBody} ${styles.venus}`}>
                <span className={styles.venusBand} />
                <span className={styles.planetShadow} />
              </div>
            </div>
          </div>

          <div className={`${styles.orbit} ${styles.orbit3}`}>
            <div className={`${styles.planetAnchor} ${styles.anchorJupiter}`}>
              <div className={`${styles.planetBody} ${styles.jupiter}`}>
                <span className={`${styles.jupiterBand} ${styles.jupiterBand1}`} />
                <span className={`${styles.jupiterBand} ${styles.jupiterBand2}`} />
                <span className={`${styles.jupiterBand} ${styles.jupiterBand3}`} />
                <span className={`${styles.jupiterBand} ${styles.jupiterBand4}`} />
                <span className={styles.jupiterSpot} />
                <span className={styles.planetShadow} />
              </div>
            </div>
            <div className={`${styles.planetAnchor} ${styles.anchorMoon}`}>
              <div className={`${styles.planetBody} ${styles.moon}`}>
                <span className={`${styles.crater} ${styles.moonCrater1}`} />
                <span className={`${styles.crater} ${styles.moonCrater2}`} />
                <span className={styles.planetShadow} />
              </div>
            </div>
          </div>

          <div className={`${styles.orbit} ${styles.orbit2}`}>
            <div className={`${styles.planetAnchor} ${styles.anchorEarth}`}>
              <div className={`${styles.planetBody} ${styles.earth}`}>
                <span className={styles.earthLand1} />
                <span className={styles.earthLand2} />
                <span className={styles.earthCap} />
                <span className={styles.planetShadow} />
              </div>
            </div>
            <div className={`${styles.planetAnchor} ${styles.anchorSaturn}`}>
              <div className={styles.saturnWrap}>
                <div className={styles.saturn}>
                  <span className={styles.saturnRingBack} />
                  <div className={styles.saturnBody}>
                    <span className={styles.saturnBand1} />
                    <span className={styles.saturnBand2} />
                    <span className={styles.planetShadow} />
                  </div>
                  <span className={styles.saturnRingFront} />
                </div>
              </div>
            </div>
          </div>

          <div className={`${styles.orbit} ${styles.orbit1}`}>
            <div className={`${styles.planetAnchor} ${styles.anchorMercury}`}>
              <div className={`${styles.planetBody} ${styles.mercury}`}>
                <span className={styles.mercuryCrater} />
                <span className={styles.planetShadow} />
              </div>
            </div>
            <div className={`${styles.planetAnchor} ${styles.anchorMars}`}>
              <div className={`${styles.planetBody} ${styles.mars}`}>
                <span className={styles.marsCrater1} />
                <span className={styles.marsCrater2} />
                <span className={styles.planetShadow} />
              </div>
            </div>
          </div>

          <div className={styles.glow} />
          <div className={styles.avatar}>
            <img className={styles.logoMark} src={logoMark} alt="" />
          </div>
        </div>
      </div>

      <div className={styles.bottomStack}>
        <h1 className={styles.title}>ASTROVEDAS</h1>

        <div className={styles.progressGroup}>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuenow={clamped}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className={styles.progressFill} style={{ width: `${clamped}%` }}>
              <span className={styles.progressMoon} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                  <path
                    d="M20.5 14.4A8.5 8.5 0 0 1 9.6 3.5a8.5 8.5 0 1 0 10.9 10.9Z"
                    fill="#FFF6E6"
                  />
                </svg>
              </span>
            </div>
          </div>
        </div>

        <p className={styles.footer}>Secure admin access · v1.0 · © 2026 ASTROVEDAS</p>
      </div>
    </div>
  );
}
