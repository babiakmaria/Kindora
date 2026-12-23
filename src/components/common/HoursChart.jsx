import React, { useState, useEffect, useRef } from 'react';
import { fetchVolunteerHours } from '../../api/analytics';
import { buildLinePath, monthLabel } from '../../utils/linePath';
import styles from './SpendingChart.module.css';

const PERIODS = [
  { label: '3 міс',  value: 3  },
  { label: '6 міс',  value: 6  },
  { label: '12 міс', value: 12 },
];

const COLOR = '#4CAF7D';

function formatHours(value, maxVal) {
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}к`;
  // Small scales (under 10 h) need a decimal, or the gridlines repeat "1, 1, 0".
  if (maxVal < 10) return value.toFixed(1).replace(/\.0$/, '');
  return String(Math.round(value));
}

function hoursText(value) {
  return Number(value).toLocaleString('uk-UA', { maximumFractionDigits: 1 });
}

// The card spans the full page width, so the SVG is drawn at the card's real
// pixel width (measured below) instead of being scaled from a fixed viewBox.
// That keeps labels the same size on any screen.
const DEFAULT_W = 1120;
const SVG_H  = 200;
const PAD_L  = 44;
const PAD_R  = 12;
const PAD_T  = 16;
const PAD_B  = 28;
const DRAW_H = SVG_H - PAD_T - PAD_B;

const GRID_FRACTIONS = [0, 0.25, 0.5, 0.75, 1];

const TOOLTIP_W   = 110;
const TOOLTIP_H   = 48;
const TOOLTIP_PAD = 6;

const HoursChart = () => {
  const [period,  setPeriod]  = useState(6);
  const [data,    setData]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [tooltip, setTooltip] = useState(null);
  const [width,   setWidth]   = useState(DEFAULT_W);
  const wrapRef = useRef(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const SVG_W  = width;
  const DRAW_W = SVG_W - PAD_L - PAD_R;

  useEffect(() => {
    setLoading(true);
    fetchVolunteerHours(period)
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, [period]);

  const values = data.map((d) => Number(d.hours));
  const maxVal = Math.max(...values, 1);
  const total  = values.reduce((sum, v) => sum + v, 0);

  const points = data.map((d, i) => {
    const hours = Number(d.hours);
    const x = PAD_L + (data.length > 1 ? (i / (data.length - 1)) * DRAW_W : DRAW_W / 2);
    const y = PAD_T + (1 - hours / maxVal) * DRAW_H;
    return { x, y, month: d.month, hours, volunteers: Number(d.volunteers) };
  });

  const linePath = buildLinePath(points);
  const areaPath = points.length > 0
    ? `${linePath} L${points[points.length - 1].x.toFixed(2)},${(PAD_T + DRAW_H).toFixed(2)} L${points[0].x.toFixed(2)},${(PAD_T + DRAW_H).toFixed(2)} Z`
    : '';

  return (
    <div className="section-card" style={{ marginBottom: 16 }}>
      <div className="section-head">
        <div className="section-title">
          Години волонтерів за {period} місяців
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="badge badge-green">Разом: {hoursText(total)} год</span>
          <div className={styles.periodSelector}>
            {PERIODS.map((p) => (
              <button
                key={p.value}
                className={`${styles.periodBtn} ${period === p.value ? styles.active : ''}`}
                onClick={() => setPeriod(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div ref={wrapRef} className={styles.chartWrap} style={{ opacity: loading ? 0.4 : 1 }}>
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className={styles.svg}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id="hoursAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor={COLOR} stopOpacity="0.22" />
              <stop offset="100%" stopColor={COLOR} stopOpacity="0"    />
            </linearGradient>
          </defs>

          {GRID_FRACTIONS.map((f) => {
            const y = PAD_T + f * DRAW_H;
            return (
              <g key={f}>
                <line
                  x1={PAD_L} y1={y}
                  x2={SVG_W - PAD_R} y2={y}
                  stroke="#E5E7EB"
                  strokeWidth="1"
                />
                <text
                  x={PAD_L - 6}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="9"
                  fill="#9CA3AF"
                >
                  {formatHours(maxVal * (1 - f), maxVal)}
                </text>
              </g>
            );
          })}

          {areaPath && (
            <path d={areaPath} fill="url(#hoursAreaGrad)" />
          )}

          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={COLOR}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {points.map((pt, i) => (
            <g
              key={i}
              onMouseEnter={() => setTooltip(pt)}
              onMouseLeave={() => setTooltip(null)}
              style={{ cursor: 'default' }}
            >
              <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={tooltip?.month === pt.month ? 5 : 3.5}
                fill={COLOR}
                stroke="#fff"
                strokeWidth="2"
                style={{ transition: 'r 0.15s' }}
              />
              <text
                x={pt.x}
                y={PAD_T + DRAW_H + 16}
                textAnchor="middle"
                fontSize="9.5"
                fill="#9CA3AF"
              >
                {monthLabel(pt.month)}
              </text>
            </g>
          ))}

          {tooltip && (() => {
            const tipX = Math.max(
              PAD_L     + TOOLTIP_W / 2 + TOOLTIP_PAD,
              Math.min(SVG_W - PAD_R - TOOLTIP_W / 2 - TOOLTIP_PAD, tooltip.x),
            );
            // Above the point; below it when the point is near the top edge.
            const above = tooltip.y - TOOLTIP_H - 10;
            const tipY  = above >= 0 ? above : tooltip.y + 12;
            return (
              <g pointerEvents="none">
                <line
                  x1={tooltip.x} y1={tooltip.y + 6}
                  x2={tooltip.x} y2={PAD_T + DRAW_H}
                  stroke={COLOR}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.5"
                />
                <rect
                  x={tipX - TOOLTIP_W / 2}
                  y={tipY}
                  width={TOOLTIP_W}
                  height={TOOLTIP_H}
                  rx="7"
                  fill="#1A1A2E"
                />
                <text
                  x={tipX}
                  y={tipY + 14}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#9CA3AF"
                >
                  {monthLabel(tooltip.month)}
                </text>
                <text
                  x={tipX}
                  y={tipY + 28}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  fill="#FFFFFF"
                >
                  {hoursText(tooltip.hours)} год
                </text>
                <text
                  x={tipX}
                  y={tipY + 41}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#9CA3AF"
                >
                  волонтерів: {tooltip.volunteers}
                </text>
              </g>
            );
          })()}
        </svg>
      </div>
    </div>
  );
};

export default HoursChart;
