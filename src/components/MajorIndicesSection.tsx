import { useId, useMemo, useState } from 'react';
import type {
  ChartTimeframe,
  MarketIndexItem,
  MarketRegionFilter,
} from '../types/market.ts';
import {
  formatNumber,
  formatShortDate,
  formatSignedNumber,
  formatSignedPercent,
  getDirection,
  getDirectionStyles,
  sliceSeriesByTimeframe,
} from '../utils/formatters.ts';

interface MajorIndicesSectionProps {
  indices: MarketIndexItem[];
  timeframe: ChartTimeframe;
  regionFilter: MarketRegionFilter;
}

function MiniSparkline({
  values,
  strokeColor,
}: {
  values: number[];
  strokeColor: string;
}) {
  if (values.length < 2) {
    return (
      <div className="h-10 w-full flex items-center text-[11px] text-stone-400">
        시계열 데이터 없음
      </div>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || Math.max(1, max * 0.01);
  const width = 160;
  const height = 40;
  const padY = 5;

  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - padY - ((v - min) / range) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-10 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function MajorIndicesSection({
  indices,
  timeframe,
  regionFilter,
}: MajorIndicesSectionProps) {
  const filteredIndices = useMemo(() => {
    if (regionFilter === 'ALL') return indices;
    return indices.filter((item) => item.region === regionFilter);
  }, [indices, regionFilter]);

  const [selectedId, setSelectedId] = useState<MarketIndexItem['id']>('KOSPI');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const gradientId = useId();

  const activeIndex = useMemo(() => {
    return (
      filteredIndices.find((item) => item.id === selectedId) ??
      filteredIndices[0] ??
      indices[0]
    );
  }, [filteredIndices, indices, selectedId]);

  const chartSeries = useMemo(() => {
    if (!activeIndex) return [];
    return sliceSeriesByTimeframe(activeIndex.series, timeframe);
  }, [activeIndex, timeframe]);

  const chartStats = useMemo(() => {
    if (chartSeries.length === 0) {
      return { min: 0, max: 0, yMin: 0, yMax: 1, periodReturnPct: 0 };
    }
    const vals = chartSeries.map((p) => p.value);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || Math.max(1, max * 0.01);
    const yPad = span * 0.12;
    const first = vals[0];
    const last = vals[vals.length - 1];
    const periodReturnPct = first !== 0 ? ((last - first) / first) * 100 : 0;
    return { min, max, yMin: min - yPad, yMax: max + yPad, periodReturnPct };
  }, [chartSeries]);

  const svgWidth = 860;
  const svgHeight = 250;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const activeDirection =
    activeIndex && activeIndex.change !== null
      ? getDirection(activeIndex.change)
      : 'flat';
  const activeStyle = getDirectionStyles(activeDirection);

  const coords = useMemo(() => {
    if (chartSeries.length === 0) return [];
    const range = chartStats.yMax - chartStats.yMin || 1;
    const denom = Math.max(1, chartSeries.length - 1);

    return chartSeries.map((pt, idx) => {
      const x = padLeft + (idx / denom) * plotW;
      const y = padTop + plotH - ((pt.value - chartStats.yMin) / range) * plotH;
      return { x, y, ...pt };
    });
  }, [chartSeries, chartStats.yMax, chartStats.yMin, plotH, plotW]);

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const inspectedPoint =
    hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];

  const timeframeLabel =
    timeframe === '1W' ? '최근 1주' : timeframe === '1M' ? '최근 1개월' : '최근 3개월';

  return (
    <section id="indices" className="py-10 border-b border-[#E4E0D8]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <p className="text-xs font-medium text-stone-500">
            한국 · 미국 핵심 주가지수
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
            주요 증시 지수
          </h2>
        </div>
        <p className="text-xs text-stone-500">
          카드를 선택하면 하단 상세 추이 차트가 해당 지수로 전환됩니다.
        </p>
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          filteredIndices.length <= 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-4'
        } gap-4`}
      >
        {filteredIndices.map((item) => {
          const hasPrice = item.price !== null;
          const dir = item.change !== null ? getDirection(item.change) : 'flat';
          const style = getDirectionStyles(dir);
          const isSelected = activeIndex?.id === item.id;
          const sliced = sliceSeriesByTimeframe(item.series, timeframe).map((s) => s.value);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setHoverIdx(null);
              }}
              aria-pressed={isSelected}
              className={`text-left p-5 rounded-xl bg-white transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D] ${
                isSelected
                  ? 'border border-[#14213D] ring-1 ring-[#14213D]/15'
                  : 'border border-[#E4E0D8] hover:border-stone-400'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-stone-500">
                  {item.region === 'KR' ? '한국' : '미국'} · {item.name}
                </span>
                <span className="text-[11px] font-mono text-stone-400 tabular-nums">
                  {item.exchange.split('·')[0].trim()}
                </span>
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-serif text-lg font-bold text-[#1C1917]">
                  {item.nameKo}
                </span>
              </div>

              {hasPrice && item.price !== null ? (
                <>
                  <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-[#1C1917] tabular-nums">
                    {formatNumber(item.price, 2)}
                  </div>

                  {item.change !== null && item.changePercent !== null ? (
                    <div
                      className={`mt-1 flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${style.text}`}
                    >
                      <span aria-hidden="true">{style.arrow}</span>
                      <span>{formatSignedNumber(item.change, 2)}</span>
                      <span>({formatSignedPercent(item.changePercent, 2)})</span>
                      <span className="sr-only">{style.label}</span>
                    </div>
                  ) : (
                    <div className="mt-1 font-mono text-xs text-stone-400">변동 정보 없음</div>
                  )}
                </>
              ) : (
                <>
                  <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-stone-400 tabular-nums">
                    —
                  </div>
                  <div className="mt-1 text-xs text-stone-500">데이터 없음 (#N/A)</div>
                </>
              )}

              <div className="mt-4 pt-3 border-t border-[#F0EDE6]">
                <MiniSparkline values={sliced} strokeColor={style.stroke} />
                {item.dayLow !== null && item.dayHigh !== null ? (
                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-stone-500 tabular-nums">
                    <span>저 {formatNumber(item.dayLow, 2)}</span>
                    <span>고 {formatNumber(item.dayHigh, 2)}</span>
                  </div>
                ) : item.prevClose !== null ? (
                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-stone-500 tabular-nums">
                    <span>전일 종가</span>
                    <span>{formatNumber(item.prevClose, 2)}</span>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-stone-400">
                    <span>전일 종가</span>
                    <span>—</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {activeIndex && (
        <div className="mt-6 p-6 bg-white border border-[#E4E0D8] rounded-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#F0EDE6]">
            <div>
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <span>{activeIndex.exchange}</span>
                <span aria-hidden="true">·</span>
                <span>{timeframeLabel} 기준 추이</span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <h3 className="font-serif text-xl font-bold text-[#1C1917]">
                  {activeIndex.nameKo} ({activeIndex.name})
                </h3>
                {inspectedPoint && (
                  <div className="flex items-baseline gap-2 font-mono tabular-nums">
                    <span className="text-lg font-semibold text-[#1C1917]">
                      {formatNumber(inspectedPoint.value, 2)}
                    </span>
                    <span className="text-xs text-stone-500">
                      {inspectedPoint.date}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {coords.length >= 2 && (
              <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-stone-500 block font-sans">전일 대비 최고</span>
                  <span className="text-sm font-semibold text-[#1C1917]">
                    {formatNumber(chartStats.max, 2)}
                  </span>
                </div>
                <div>
                  <span className="text-stone-500 block font-sans">전일 대비 최저</span>
                  <span className="text-sm font-semibold text-[#1C1917]">
                    {formatNumber(chartStats.min, 2)}
                  </span>
                </div>
                <div>
                  <span className="text-stone-500 block font-sans">등락률</span>
                  <span
                    className={`text-sm font-semibold ${
                      getDirectionStyles(getDirection(chartStats.periodReturnPct)).text
                    }`}
                  >
                    {formatSignedPercent(chartStats.periodReturnPct, 2)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5">
            {coords.length >= 2 ? (
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-56 sm:h-64 select-none"
                role="img"
                aria-label={`${activeIndex.nameKo} ${timeframeLabel} 추이 차트`}
                onMouseLeave={() => setHoverIdx(null)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * svgWidth;
                  let nearest = 0;
                  let bestDist = Infinity;
                  coords.forEach((pt, idx) => {
                    const dist = Math.abs(pt.x - relX);
                    if (dist < bestDist) {
                      bestDist = dist;
                      nearest = idx;
                    }
                  });
                  setHoverIdx(nearest);
                }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={activeStyle.stroke} stopOpacity="0.16" />
                    <stop offset="100%" stopColor={activeStyle.stroke} stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = padTop + plotH * ratio;
                  const val =
                    chartStats.yMax - (chartStats.yMax - chartStats.yMin) * ratio;
                  return (
                    <g key={ratio}>
                      <line
                        x1={padLeft}
                        x2={svgWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke="#EFECE6"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={svgWidth - padRight}
                        y={y - 5}
                        textAnchor="end"
                        className="fill-stone-400 text-[10px] font-mono tabular-nums"
                      >
                        {formatNumber(val, 2)}
                      </text>
                    </g>
                  );
                })}

                <path d={areaPath} fill={`url(#${gradientId})`} />
                <path
                  d={linePath}
                  fill="none"
                  stroke={activeStyle.stroke}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {coords.map((pt) => (
                  <circle
                    key={pt.date}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.2"
                    fill="#FFFFFF"
                    stroke={activeStyle.stroke}
                    strokeWidth="1.8"
                  />
                ))}

                {inspectedPoint && (
                  <g>
                    <line
                      x1={inspectedPoint.x}
                      x2={inspectedPoint.x}
                      y1={padTop}
                      y2={padTop + plotH}
                      stroke="#A8A29E"
                      strokeDasharray="2 3"
                    />
                    <circle
                      cx={inspectedPoint.x}
                      cy={inspectedPoint.y}
                      r="5"
                      fill="#FFFFFF"
                      stroke={activeStyle.stroke}
                      strokeWidth="2.4"
                    />
                  </g>
                )}

                {coords
                  .filter((_, idx) => {
                    const step = Math.max(1, Math.floor(coords.length / 6));
                    return idx === 0 || idx === coords.length - 1 || idx % step === 0;
                  })
                  .map((pt, idx, arr) => (
                    <text
                      key={`${pt.date}-${idx}`}
                      x={pt.x}
                      y={svgHeight - 8}
                      textAnchor={
                        idx === 0 ? 'start' : idx === arr.length - 1 ? 'end' : 'middle'
                      }
                      className="fill-stone-400 text-[10px] font-mono tabular-nums"
                    >
                      {formatShortDate(pt.date)}
                    </text>
                  ))}
              </svg>
            ) : (
              <div className="h-56 flex flex-col items-center justify-center text-center text-sm text-stone-500">
                <p>현재 {activeIndex.nameKo} 지수 데이터를 수신하지 못했습니다 (#N/A).</p>
                <p className="mt-1 text-xs text-stone-400">
                  구글 시트에 수치가 반영되면 전일 대비 추이 차트가 자동으로 표시됩니다.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
