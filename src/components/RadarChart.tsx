'use client';

interface RadarChartProps {
  labels: string[];
  values: number[];
  maxValue: number;
  size?: number;
}

export default function RadarChart({ labels, values, maxValue, size = 240 }: RadarChartProps) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.38;
  const levels = 3; // grid rings: 3, 6, 9

  const n = labels.length;
  const angleStep = (2 * Math.PI) / n;
  const startAngle = -Math.PI / 2; // start from top

  function polarToCart(angle: number, r: number) {
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  }

  // Grid rings
  const gridRings = Array.from({ length: levels }, (_, i) => {
    const r = (radius / levels) * (i + 1);
    const points = Array.from({ length: n }, (_, j) => {
      const a = startAngle + j * angleStep;
      return polarToCart(a, r);
    });
    return points.map((p) => `${p.x},${p.y}`).join(' ');
  });

  // Axis lines
  const axes = Array.from({ length: n }, (_, i) => {
    const a = startAngle + i * angleStep;
    return polarToCart(a, radius);
  });

  // Data polygon
  const dataPoints = values.map((v, i) => {
    const a = startAngle + i * angleStep;
    const r = (Math.min(v, maxValue) / maxValue) * radius;
    return polarToCart(a, r);
  });
  const dataPath = dataPoints.map((p) => `${p.x},${p.y}`).join(' ');

  // Label positions (slightly outside the chart)
  const labelPositions = labels.map((_, i) => {
    const a = startAngle + i * angleStep;
    return polarToCart(a, radius + 20);
  });

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto"
      role="img"
      aria-label={`スコアチャート: ${labels.map((l, i) => `${l} ${values[i].toFixed(1)}`).join(', ')}`}
    >
      <title>スコアチャート: {labels.map((l, i) => `${l} ${values[i].toFixed(1)}`).join(', ')}</title>
      {/* Grid rings */}
      {gridRings.map((points, i) => (
        <polygon
          key={`ring-${i}`}
          points={points}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="1"
        />
      ))}

      {/* Axis lines */}
      {axes.map((p, i) => (
        <line
          key={`axis-${i}`}
          x1={cx}
          y1={cy}
          x2={p.x}
          y2={p.y}
          stroke="#e2e8f0"
          strokeWidth="1"
        />
      ))}

      {/* Data polygon */}
      <polygon
        points={dataPath}
        fill="rgba(59, 130, 246, 0.2)"
        stroke="rgb(59, 130, 246)"
        strokeWidth="2"
      />

      {/* Data points */}
      {dataPoints.map((p, i) => (
        <circle
          key={`point-${i}`}
          cx={p.x}
          cy={p.y}
          r="4"
          fill="rgb(59, 130, 246)"
        />
      ))}

      {/* Labels */}
      {labelPositions.map((p, i) => (
        <text
          key={`label-${i}`}
          x={p.x}
          y={p.y}
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-[10px] fill-slate-600 font-medium"
        >
          {labels[i]}
        </text>
      ))}

      {/* Score values */}
      {dataPoints.map((p, i) => (
        <text
          key={`val-${i}`}
          x={p.x}
          y={p.y - 10}
          textAnchor="middle"
          className="text-[9px] fill-blue-600 font-bold"
        >
          {values[i].toFixed(1)}
        </text>
      ))}

      {/* Level labels on first axis */}
      {Array.from({ length: levels }, (_, i) => {
        const r = (radius / levels) * (i + 1);
        const val = (maxValue / levels) * (i + 1);
        const p = polarToCart(startAngle, r);
        return (
          <text
            key={`level-${i}`}
            x={p.x + 12}
            y={p.y}
            className="text-[8px] fill-slate-400"
            dominantBaseline="middle"
          >
            {val}
          </text>
        );
      })}
    </svg>
  );
}
