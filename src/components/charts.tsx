import { useMemo, useRef, useState } from "react";

export interface Series {
  name: string;
  color: string;
  values: (number | null)[];
}

interface LineChartProps {
  labels: string[];
  series: Series[];
  format?: (v: number) => string;
  height?: number;
  /** Draw a dashed reference line (e.g. K/D 1.0). */
  reference?: number;
  ariaLabel: string;
}

function niceTicks(min: number, max: number, count = 4) {
  if (min === max) {
    min = min - 1;
    max = max + 1;
  }
  const span = max - min;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const norm = step0 / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

/** Line chart with crosshair + tooltip, legend for 2+ series, and a table view. */
export function LineChart({ labels, series, format = (v) => v.toFixed(2), height = 220, reference, ariaLabel }: LineChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const W = 640;
  const H = height;
  const pad = { l: 44, r: 16, t: 12, b: 28 };

  const { ticks, x, y } = useMemo(() => {
    const vals = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
    if (reference !== undefined) vals.push(reference);
    const min = Math.min(...vals, 0);
    const max = Math.max(...vals, 0.0001);
    const ticks = niceTicks(min, max);
    const lo = ticks[0];
    const hi = ticks[ticks.length - 1];
    const n = Math.max(1, labels.length - 1);
    return {
      ticks,
      x: (i: number) => pad.l + (labels.length === 1 ? (W - pad.l - pad.r) / 2 : (i / n) * (W - pad.l - pad.r)),
      y: (v: number) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b),
    };
  }, [series, labels.length, H, reference]);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    let bestD = Infinity;
    labels.forEach((_, i) => {
      const d = Math.abs(x(i) - px);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setHover(best);
  };

  const labelEvery = Math.max(1, Math.ceil(labels.length / 6));

  return (
    <div className="chart" ref={wrap}>
      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        style={{ touchAction: "pan-y" }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text className="tick" x={pad.l - 8} y={y(t) + 3} textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        {reference !== undefined && (
          <line x1={pad.l} x2={W - pad.r} y1={y(reference)} y2={y(reference)} stroke="var(--axis)" strokeDasharray="4 4" />
        )}
        {labels.map((l, i) =>
          i % labelEvery === 0 || i === labels.length - 1 ? (
            <text key={i} className="tick" x={x(i)} y={H - 8} textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--axis)" />}
        {series.map((s) => {
          let d = "";
          s.values.forEach((v, i) => {
            if (v === null) return;
            d += `${d ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
          });
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {labels.length <= 12 &&
                s.values.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={3} fill={s.color} />))}
              {hover !== null && s.values[hover] !== null && (
                <circle cx={x(hover)} cy={y(s.values[hover]!)} r={5} fill={s.color} stroke="var(--panel)" strokeWidth={2} />
              )}
            </g>
          );
        })}
        <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} fill="transparent" />
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(Math.min(...series.map((s) => (s.values[hover] === null ? H : y(s.values[hover]!)))) / H) * 100}%` }}>
          <div className="t">{labels[hover]}</div>
          {series.map((s) => (
            <div className="row" key={s.name}>
              <span>
                <span className="swatch" style={{ background: s.color }} />
                {s.name}
              </span>
              <b className="num">{s.values[hover] === null ? "—" : format(s.values[hover]!)}</b>
            </div>
          ))}
        </div>
      )}
      <div style={{ marginTop: 6 }}>
        <button className="linkish small" onClick={() => setShowTable((v) => !v)}>
          {showTable ? "Hide table" : "Show as table"}
        </button>
      </div>
      {showTable && (
        <div className="table-wrap" style={{ marginTop: 8, maxHeight: 260 }}>
          <table className="data">
            <thead>
              <tr>
                <th>Point</th>
                {series.map((s) => (
                  <th key={s.name} className="n">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {labels.map((l, i) => (
                <tr key={i}>
                  <td>{l}</td>
                  {series.map((s) => (
                    <td key={s.name} className="n">
                      {s.values[i] === null ? "—" : format(s.values[i]!)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export interface PairBar {
  label: string;
  raw: number | null;
  wtd: number | null;
  note?: string;
}

/** Horizontal raw-vs-weighted bars for rates between 0 and 1, with a 50% reference. */
export function PairBars({ rows }: { rows: PairBar[] }) {
  return (
    <div className="bars" role="list">
      {rows.map((r) => {
        const tip = `${r.label}: raw ${r.raw === null ? "—" : Math.round(r.raw * 100) + "%"}, weighted ${r.wtd === null ? "—" : Math.round(r.wtd * 100) + "%"}${r.note ? ` · ${r.note}` : ""}`;
        return (
          <div className="bar-row" role="listitem" key={r.label} title={tip}>
            <span className="truncate">{r.label}</span>
            <div className="bar-track">
              <span className="mid" aria-hidden="true" />
              <div className="bar raw" style={{ width: `${(r.raw ?? 0) * 100}%` }} />
              <div className="bar wtd" style={{ width: `${(r.wtd ?? 0) * 100}%` }} />
            </div>
            <span className="bar-val">
              {r.raw === null ? "—" : `${Math.round(r.raw * 100)}%`} / <b>{r.wtd === null ? "—" : `${Math.round(r.wtd * 100)}%`}</b>
            </span>
          </div>
        );
      })}
    </div>
  );
}
