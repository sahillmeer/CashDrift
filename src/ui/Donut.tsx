export interface DonutSegment {
  name: string;
  pct: number;
  color: string;
}

interface DonutProps {
  segments: DonutSegment[];
  centreTop: string;
  centreValue: string;
  active: number | null;
  onActiveChange: (index: number | null) => void;
  /** Optional explicit selection (click/tap), e.g. to pin a category detail. */
  onSelect?: (index: number | null) => void;
}

export function Donut({ segments, centreTop, centreValue, active, onActiveChange, onSelect }: DonutProps) {
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={`Breakdown: ${centreValue}`}>
      {segments.map((seg, i) => {
        const len = (seg.pct / 100) * c;
        const dashOffset = -offset;
        offset += len;
        return (
          <circle
            key={seg.name}
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth={active === i ? 26 : 20}
            strokeDasharray={`${Math.max(len - 4, 0)} ${c}`}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 70 70)"
            opacity={active === null || active === i ? 1 : 0.3}
            className="donut-segment"
            onMouseEnter={() => onActiveChange(i)}
            onMouseLeave={() => onActiveChange(null)}
            onClick={onSelect ? () => onSelect(i) : undefined}
            style={onSelect ? { cursor: "pointer" } : undefined}
          />
        );
      })}
      <text x="70" y="66" textAnchor="middle" className="donut-center-top">
        {centreTop}
      </text>
      <text x="70" y="88" textAnchor="middle" className="donut-center-value">
        {centreValue}
      </text>
    </svg>
  );
}
