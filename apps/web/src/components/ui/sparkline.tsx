/** A small trend line. Plain SVG: no chart library is needed for Sprint 1. */
export function Sparkline({
  values,
  width = 218,
  height = 24,
  label,
}: {
  values: number[];
  width?: number;
  height?: number;
  label: string;
}) {
  if (values.length < 2) {
    // Not enough points for a trend: a flat baseline keeps the card layout stable.
    return (
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${label}: not enough data for a trend`}
      >
        <line
          x1="0"
          y1={height - 2}
          x2={width}
          y2={height - 2}
          stroke="var(--color-border-strong)"
          strokeWidth="1.5"
        />
      </svg>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const points = values
    .map(
      (value, index) =>
        `${(index * step).toFixed(1)},${(height - 3 - ((value - min) / span) * (height - 6)).toFixed(1)}`,
    )
    .join(' ');
  return (
    <svg width={width} height={height} role="img" aria-label={label}>
      <polyline
        points={points}
        fill="none"
        stroke="var(--color-brand-default)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
