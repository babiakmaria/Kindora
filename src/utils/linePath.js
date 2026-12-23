// Shared helpers for the monthly line charts on the analytics page
// (SpendingChart, HoursChart).

export const UK_MONTHS = [
  'Січ', 'Лют', 'Бер', 'Квіт', 'Трав', 'Черв',
  'Лип', 'Серп', 'Вер', 'Жовт', 'Лист', 'Груд',
];

export function monthLabel(isoMonth) {
  const idx = parseInt(isoMonth.split('-')[1], 10) - 1;
  return UK_MONTHS[idx] ?? isoMonth;
}

/**
 * Fritsch-Carlson monotone cubic interpolation.
 * Returns an SVG path string "M x0,y0 C ... xn,yn".
 */
export function buildLinePath(pts) {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  if (pts.length === 2) {
    return `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)} L${pts[1].x.toFixed(2)},${pts[1].y.toFixed(2)}`;
  }

  const n = pts.length;

  const secants = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    secants.push(dx === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx);
  }

  const tangents = new Array(n);
  tangents[0]     = secants[0];
  tangents[n - 1] = secants[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangents[i] = secants[i - 1] * secants[i] <= 0
      ? 0
      : (secants[i - 1] + secants[i]) / 2;
  }

  for (let i = 0; i < n - 1; i++) {
    if (secants[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const alpha = tangents[i]     / secants[i];
      const beta  = tangents[i + 1] / secants[i];
      const tau   = alpha * alpha + beta * beta;
      if (tau > 9) {
        const s = 3 / Math.sqrt(tau);
        tangents[i]     = s * alpha * secants[i];
        tangents[i + 1] = s * beta  * secants[i];
      }
    }
  }

  let d = `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx   = pts[i + 1].x - pts[i].x;
    const cp1x = pts[i].x     + dx / 3;
    const cp1y = pts[i].y     + (tangents[i]     * dx) / 3;
    const cp2x = pts[i + 1].x - dx / 3;
    const cp2y = pts[i + 1].y - (tangents[i + 1] * dx) / 3;
    d += ` C${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${pts[i + 1].x.toFixed(2)},${pts[i + 1].y.toFixed(2)}`;
  }
  return d;
}
