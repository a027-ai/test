import type { ChartTimeframe, TimeSeriesPoint } from '../types/market.ts';

export function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString('ko-KR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSignedNumber(value: number, decimals = 2): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatNumber(value, decimals)}`;
}

export function formatSignedPercent(value: number, decimals = 2): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(decimals)}%`;
}

export type Direction = 'up' | 'down' | 'flat';

export function getDirection(value: number): Direction {
  if (value > 0) return 'up';
  if (value < 0) return 'down';
  return 'flat';
}

export function getDirectionStyles(direction: Direction) {
  if (direction === 'up') {
    return {
      text: 'text-[#B91C1C]',
      surface: 'bg-[#FEF2F2]',
      stroke: '#B91C1C',
      fill: 'rgba(185, 28, 28, 0.08)',
      arrow: '▲',
      label: '상승',
    };
  }
  if (direction === 'down') {
    return {
      text: 'text-[#1D4ED8]',
      surface: 'bg-[#EFF6FF]',
      stroke: '#1D4ED8',
      fill: 'rgba(29, 78, 216, 0.08)',
      arrow: '▼',
      label: '하락',
    };
  }
  return {
    text: 'text-stone-600',
    surface: 'bg-stone-100',
    stroke: '#57534E',
    fill: 'rgba(87, 83, 78, 0.08)',
    arrow: '—',
    label: '보합',
  };
}

export function sliceSeriesByTimeframe(
  series: TimeSeriesPoint[],
  timeframe: ChartTimeframe,
): TimeSeriesPoint[] {
  if (series.length === 0) return [];
  if (timeframe === '1W') return series.slice(-6);
  if (timeframe === '1M') return series.slice(-22);
  return series;
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}
