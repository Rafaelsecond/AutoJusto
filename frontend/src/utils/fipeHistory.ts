import type { FipeHistoryPoint } from '../types/api';

const PT_MONTHS: Record<string, { num: number; short: string }> = {
  janeiro: { num: 1, short: 'Jan' },
  fevereiro: { num: 2, short: 'Fev' },
  marco: { num: 3, short: 'Mar' },
  março: { num: 3, short: 'Mar' },
  abril: { num: 4, short: 'Abr' },
  maio: { num: 5, short: 'Mai' },
  junho: { num: 6, short: 'Jun' },
  julho: { num: 7, short: 'Jul' },
  agosto: { num: 8, short: 'Ago' },
  setembro: { num: 9, short: 'Set' },
  outubro: { num: 10, short: 'Out' },
  novembro: { num: 11, short: 'Nov' },
  dezembro: { num: 12, short: 'Dez' },
};

export function parseMonthInfo(label: string): { sortKey: number; shortLabel: string } | null {
  const match = label.trim().toLowerCase().match(/([a-zç]+)\s+de\s+(\d{4})/);
  if (!match) return null;
  const info = PT_MONTHS[match[1]];
  if (!info) return null;
  const year = Number(match[2]);
  return {
    sortKey: year * 100 + info.num,
    shortLabel: `${info.short}/${String(year).slice(-2)}`,
  };
}

export function sortHistoryChronologically(points: FipeHistoryPoint[]): FipeHistoryPoint[] {
  return [...points]
    .map((point, index) => ({
      point,
      index,
      parsed: parseMonthInfo(point.month),
    }))
    .sort((a, b) => {
      if (a.parsed && b.parsed) return a.parsed.sortKey - b.parsed.sortKey;
      return a.index - b.index;
    })
    .map((entry) => entry.point);
}

export function getShortMonthLabel(label: string): string {
  const parsed = parseMonthInfo(label);
  if (parsed) return parsed.shortLabel;
  return label.slice(0, 8);
}

export function computeSeriesTrend(
  points: FipeHistoryPoint[],
  fallback: number | null,
): number | null {
  if (points.length >= 2 && points[0].price_brl > 0) {
    const first = points[0].price_brl;
    const last = points[points.length - 1].price_brl;
    return Math.round(((last - first) / first) * 1000) / 10;
  }
  return fallback;
}
