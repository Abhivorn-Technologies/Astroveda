/** Small dark ▶ tile used for video rows (Figma "▶" thumbnail). */
export function VideoThumb({ width = 64, height = 40 }: { width?: number; height?: number }) {
  return (
    <span
      aria-hidden
      style={{
        width,
        height,
        flex: '0 0 auto',
        borderRadius: 8,
        background: 'var(--color-sidebar)',
        color: '#fff',
        display: 'grid',
        placeItems: 'center',
        fontSize: Math.round(height * 0.35),
      }}
    >
      ▶
    </span>
  );
}
