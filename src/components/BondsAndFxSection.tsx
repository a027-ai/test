import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type {
  BondYieldItem,
  ChartTimeframe,
  ExchangeRateData,
} from '../types/market.ts';
import {
  formatNumber,
  formatShortDate,
  formatSignedNumber,
  getDirection,
  getDirectionStyles,
  sliceSeriesByTimeframe,
} from '../utils/formatters.ts';

interface BondsAndFxSectionProps {
  bonds: {
    items: BondYieldItem[];
    spreadBp: number | null;
  };
  fx: ExchangeRateData;
  timeframe: ChartTimeframe;
}

export function BondsAndFxSection({ bonds, fx, timeframe }: BondsAndFxSectionProps) {
  const [hoverBondIdx, setHoverBondIdx] = useState<number | null>(null);
  const [hoverFxIdx, setHoverFxIdx] = useState<number | null>(null);
  const [usdInput, setUsdInput] = useState<string>('1000');
  const [krwInput, setKrwInput] = useState<string>(() =>
    fx.rate !== null ? String(Math.round(1000 * fx.rate)) : '',
  );
  const [lastEdited, setLastEdited] = useState<'USD' | 'KRW'>('USD');

  const us10y = bonds.items.find((b) => b.id === 'US10Y') ?? bonds.items[0];
  const us30y = bonds.items.find((b) => b.id === 'US30Y') ?? bonds.items[1];

  const bondChartData = useMemo(() => {
    const s10 = sliceSeriesByTimeframe(us10y?.series ?? [], timeframe);
    const s30 = sliceSeriesByTimeframe(us30y?.series ?? [], timeframe);
    const len = Math.min(s10.length, s30.length);
    const aligned = [];
    for (let i = 0; i < len; i += 1) {
      aligned.push({
        date: s10[i].date,
        y10: s10[i].value,
        y30: s30[i].value,
      });
    }
    return aligned;
  }, [us10y, us30y, timeframe]);

  const bondMinMax = useMemo(() => {
    if (bondChartData.length === 0) return { min: 3.5, max: 5.5 };
    const all = bondChartData.flatMap((d) => [d.y10, d.y30]);
    const min = Math.min(...all);
    const max = Math.max(...all);
    const pad = Math.max(0.05, (max - min) * 0.15);
    return { min: min - pad, max: max + pad };
  }, [bondChartData]);

  const bondW = 540;
  const bondH = 210;
  const bPadL = 16;
  const bPadR = 48;
  const bPadT = 16;
  const bPadB = 28;
  const bPlotW = bondW - bPadL - bPadR;
  const bPlotH = bondH - bPadT - bPadB;

  const bondCoords = useMemo(() => {
    if (bondChartData.length === 0) return [];
    const range = bondMinMax.max - bondMinMax.min || 0.5;
    const denom = Math.max(1, bondChartData.length - 1);
    return bondChartData.map((pt, idx) => {
      const x = bPadL + (idx / denom) * bPlotW;
      const y10Pos = bPadT + bPlotH - ((pt.y10 - bondMinMax.min) / range) * bPlotH;
      const y30Pos = bPadT + bPlotH - ((pt.y30 - bondMinMax.min) / range) * bPlotH;
      return { ...pt, x, y10Pos, y30Pos };
    });
  }, [bondChartData, bondMinMax, bPlotH, bPlotW]);

  const inspectedBond =
    hoverBondIdx !== null && bondCoords[hoverBondIdx]
      ? bondCoords[hoverBondIdx]
      : bondCoords[bondCoords.length - 1];

  const fxSeries = useMemo(
    () => sliceSeriesByTimeframe(fx.series, timeframe),
    [fx.series, timeframe],
  );
  const fxStats = useMemo(() => {
    if (fxSeries.length === 0) {
      const base = fx.rate ?? 1350;
      return { min: base - 10, max: base + 10, yMin: base - 12, yMax: base + 12 };
    }
    const vals = fxSeries.map((s) => s.value);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const yPad = span * 0.15;
    return { min, max, yMin: min - yPad, yMax: max + yPad };
  }, [fxSeries, fx.rate]);

  const fxW = 420;
  const fxH = 148;
  const fPadL = 12;
  const fPadR = 52;
  const fPadT = 14;
  const fPadB = 24;
  const fPlotW = fxW - fPadL - fPadR;
  const fPlotH = fxH - fPadT - fPadB;

  const fxCoords = useMemo(() => {
    if (fxSeries.length === 0) return [];
    const range = fxStats.yMax - fxStats.yMin || 1;
    const denom = Math.max(1, fxSeries.length - 1);
    return fxSeries.map((pt, idx) => ({
      ...pt,
      x: fPadL + (idx / denom) * fPlotW,
      y: fPadT + fPlotH - ((pt.value - fxStats.yMin) / range) * fPlotH,
    }));
  }, [fxSeries, fxStats, fPlotH, fPlotW]);

  const inspectedFx =
    hoverFxIdx !== null && fxCoords[hoverFxIdx]
      ? fxCoords[hoverFxIdx]
      : fxCoords[fxCoords.length - 1];

  const fxDir = fx.change !== null ? getDirection(fx.change) : 'flat';
  const fxStyle = getDirectionStyles(fxDir);

  const displayedUsd =
    lastEdited === 'USD'
      ? usdInput
      : (() => {
          const parsed = Number(krwInput.replace(/,/g, ''));
          if (!Number.isFinite(parsed) || fx.rate === null || fx.rate <= 0) return '';
          return (parsed / fx.rate).toFixed(2);
        })();

  const displayedKrw =
    lastEdited === 'KRW'
      ? krwInput
      : (() => {
          const parsed = Number(usdInput.replace(/,/g, ''));
          if (!Number.isFinite(parsed) || fx.rate === null) return '';
          return Math.round(parsed * fx.rate).toLocaleString('ko-KR');
        })();

  const handleUsdChange = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    setLastEdited('USD');
    setUsdInput(cleaned);
  };

  const handleKrwChange = (val: string) => {
    const cleaned = val.replace(/[^0-9]/g, '');
    setLastEdited('KRW');
    setKrwInput(cleaned ? Number(cleaned).toLocaleString('ko-KR') : '');
  };

  const rangePositionPct = useMemo(() => {
    if (fx.rate === null) return 50;
    const span = fxStats.max - fxStats.min;
    if (span <= 0) return 50;
    const clamped = Math.min(Math.max((fx.rate - fxStats.min) / span, 0), 1);
    return Math.round(clamped * 100);
  }, [fx.rate, fxStats]);

  return (
    <section className="py-10 border-b border-[#E4E0D8]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* REQ-12: 채권금리 */}
        <div
          id="yields"
          className="lg:col-span-7 p-6 bg-white border border-[#E4E0D8] rounded-xl flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#F0EDE6]">
              <div>
                <p className="text-xs font-medium text-stone-500">
                  미국 국채 수익률 (US Treasury Yields)
                </p>
                <h2 className="mt-1 font-serif text-2xl font-bold text-[#1C1917]">
                  채권 금리 동향
                </h2>
              </div>
              <div className="text-xs font-mono text-stone-500 tabular-nums">
                30Y–10Y 스프레드{' '}
                <span className="font-semibold text-[#1C1917]">
                  {bonds.spreadBp !== null ? `${formatSignedNumber(bonds.spreadBp, 1)}bp` : '—'}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[us10y, us30y].filter(Boolean).map((bond) => {
                const dir = bond.change !== null ? getDirection(bond.change) : 'flat';
                const style = getDirectionStyles(dir);
                const is10Y = bond.id === 'US10Y';
                return (
                  <div
                    key={bond.id}
                    className="pb-4 sm:pb-0 border-b sm:border-b-0 border-[#F0EDE6]"
                  >
                    <div className="flex items-center gap-2 text-xs text-stone-500">
                      <span
                        className="inline-block w-3 h-0.5"
                        style={{ backgroundColor: is10Y ? '#14213D' : '#9A3412' }}
                        aria-hidden="true"
                      />
                      <span>{bond.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{bond.id === 'US10Y' ? '10Y' : '30Y'}</span>
                    </div>

                    {bond.yield !== null ? (
                      <>
                        <div className="mt-2 font-mono text-3xl font-semibold text-[#1C1917] tabular-nums">
                          {bond.yield.toFixed(2)}
                          <span className="text-lg font-medium text-stone-500 ml-0.5">%</span>
                        </div>
                        {bond.change !== null && bond.changeBp !== null ? (
                          <div
                            className={`mt-1 flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${style.text}`}
                          >
                            <span aria-hidden="true">{style.arrow}</span>
                            <span>
                              {bond.change > 0 ? '+' : ''}
                              {bond.change.toFixed(2)}%p
                            </span>
                            <span className="text-stone-400">
                              ({bond.changeBp > 0 ? '+' : ''}
                              {bond.changeBp.toFixed(1)}bp)
                            </span>
                          </div>
                        ) : (
                          <div className="mt-1 font-mono text-xs text-stone-400">변동 정보 없음</div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="mt-2 font-mono text-3xl font-semibold text-stone-400 tabular-nums">
                          —
                        </div>
                        <div className="mt-1 text-xs text-stone-500">데이터 없음 (#N/A)</div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#F0EDE6]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
              <div className="flex items-center gap-4 text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#14213D] inline-block" aria-hidden="true" />
                  10년물
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#9A3412] inline-block" aria-hidden="true" />
                  30년물
                </span>
              </div>
              {inspectedBond && (
                <div className="font-mono text-stone-600 tabular-nums">
                  {inspectedBond.date} · 10Y{' '}
                  <strong className="text-[#14213D]">{inspectedBond.y10.toFixed(2)}%</strong> · 30Y{' '}
                  <strong className="text-[#9A3412]">{inspectedBond.y30.toFixed(2)}%</strong>
                </div>
              )}
            </div>

            {bondCoords.length >= 2 ? (
              <svg
                viewBox={`0 0 ${bondW} ${bondH}`}
                className="w-full h-48 select-none"
                role="img"
                aria-label="미국 국채 10년물 및 30년물 금리 추이 비교 차트"
                onMouseLeave={() => setHoverBondIdx(null)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * bondW;
                  let nearest = 0;
                  let best = Infinity;
                  bondCoords.forEach((pt, idx) => {
                    const d = Math.abs(pt.x - relX);
                    if (d < best) {
                      best = d;
                      nearest = idx;
                    }
                  });
                  setHoverBondIdx(nearest);
                }}
              >
                {[0, 0.5, 1].map((ratio) => {
                  const y = bPadT + bPlotH * ratio;
                  const val =
                    bondMinMax.max - (bondMinMax.max - bondMinMax.min) * ratio;
                  return (
                    <g key={ratio}>
                      <line
                        x1={bPadL}
                        x2={bondW - bPadR}
                        y1={y}
                        y2={y}
                        stroke="#EFECE6"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={bondW - 4}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-stone-400 text-[10px] font-mono tabular-nums"
                      >
                        {val.toFixed(2)}%
                      </text>
                    </g>
                  );
                })}

                <path
                  d={bondCoords
                    .map(
                      (pt, idx) =>
                        `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y30Pos.toFixed(1)}`,
                    )
                    .join(' ')}
                  fill="none"
                  stroke="#9A3412"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={bondCoords
                    .map(
                      (pt, idx) =>
                        `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y10Pos.toFixed(1)}`,
                    )
                    .join(' ')}
                  fill="none"
                  stroke="#14213D"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {bondCoords.map((pt) => (
                  <g key={pt.date}>
                    <circle
                      cx={pt.x}
                      cy={pt.y30Pos}
                      r="3"
                      fill="#FFFFFF"
                      stroke="#9A3412"
                      strokeWidth="1.8"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y10Pos}
                      r="3"
                      fill="#FFFFFF"
                      stroke="#14213D"
                      strokeWidth="1.8"
                    />
                  </g>
                ))}

                {inspectedBond && (
                  <g>
                    <line
                      x1={inspectedBond.x}
                      x2={inspectedBond.x}
                      y1={bPadT}
                      y2={bPadT + bPlotH}
                      stroke="#A8A29E"
                      strokeDasharray="2 3"
                    />
                    <circle
                      cx={inspectedBond.x}
                      cy={inspectedBond.y30Pos}
                      r="4.2"
                      fill="#FFFFFF"
                      stroke="#9A3412"
                      strokeWidth="2.2"
                    />
                    <circle
                      cx={inspectedBond.x}
                      cy={inspectedBond.y10Pos}
                      r="4.2"
                      fill="#FFFFFF"
                      stroke="#14213D"
                      strokeWidth="2.2"
                    />
                  </g>
                )}

                {bondCoords
                  .filter((_, idx) => {
                    const step = Math.max(1, Math.floor(bondCoords.length / 5));
                    return idx === 0 || idx === bondCoords.length - 1 || idx % step === 0;
                  })
                  .map((pt, idx, arr) => (
                    <text
                      key={`${pt.date}-${idx}`}
                      x={pt.x}
                      y={bondH - 6}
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
              <div className="h-44 flex items-center justify-center text-xs text-stone-500">
                국채 금리 추이 데이터를 표시할 수 없습니다.
              </div>
            )}
          </div>
        </div>

        {/* REQ-13: 원/달러 환율 */}
        <div
          id="fx"
          className="lg:col-span-5 p-6 bg-white border border-[#E4E0D8] rounded-xl flex flex-col justify-between"
        >
          <div>
            <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-[#F0EDE6]">
              <div>
                <p className="text-xs font-medium text-stone-500">
                  {fx.sourceName}
                  {fx.degreeCount ? ` · ${fx.degreeCount}회차` : ''}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-bold text-[#1C1917]">
                  원/달러 환율
                </h2>
              </div>
              <span className="text-xs font-mono text-stone-500 tabular-nums">
                {fx.pair}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
              {fx.rate !== null ? (
                <>
                  <div className="font-mono text-3xl sm:text-4xl font-semibold text-[#1C1917] tabular-nums">
                    {formatNumber(fx.rate, 2)}
                    <span className="text-lg font-medium text-stone-500 ml-1">원</span>
                  </div>
                  {fx.change !== null && fx.changePercent !== null ? (
                    <div
                      className={`flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${fxStyle.text}`}
                    >
                      <span aria-hidden="true">{fxStyle.arrow}</span>
                      <span>{formatSignedNumber(fx.change, 2)}원</span>
                      <span>
                        ({fx.changePercent > 0 ? '+' : ''}
                        {fx.changePercent.toFixed(2)}%)
                      </span>
                    </div>
                  ) : (
                    <div className="font-mono text-xs text-stone-400">변동 정보 없음</div>
                  )}
                </>
              ) : (
                <div className="font-mono text-3xl font-semibold text-stone-400">
                  데이터 없음 (#N/A)
                </div>
              )}
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] font-mono text-stone-500 tabular-nums mb-1.5">
                <span>전일 대비 최저 {formatNumber(fxStats.min, 2)}</span>
                <span>최고 {formatNumber(fxStats.max, 2)}</span>
              </div>
              <div className="relative h-1.5 w-full bg-[#EFECE6] rounded-full">
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[#14213D] rounded-full border-2 border-white"
                  style={{ left: `${rangePositionPct}%` }}
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#F0EDE6]">
              <div className="flex items-center justify-between text-[11px] text-stone-500 mb-2">
                <span>환율 추이</span>
                {inspectedFx && (
                  <span className="font-mono tabular-nums text-stone-700">
                    {inspectedFx.date} · {formatNumber(inspectedFx.value, 2)}원
                  </span>
                )}
              </div>
              {fxCoords.length >= 2 ? (
                <svg
                  viewBox={`0 0 ${fxW} ${fxH}`}
                  className="w-full h-36 select-none"
                  role="img"
                  aria-label="원/달러 환율 추이 차트"
                  onMouseLeave={() => setHoverFxIdx(null)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * fxW;
                    let nearest = 0;
                    let best = Infinity;
                    fxCoords.forEach((pt, idx) => {
                      const d = Math.abs(pt.x - relX);
                      if (d < best) {
                        best = d;
                        nearest = idx;
                      }
                    });
                    setHoverFxIdx(nearest);
                  }}
                >
                  {[0, 0.5, 1].map((ratio) => {
                    const y = fPadT + fPlotH * ratio;
                    const val = fxStats.yMax - (fxStats.yMax - fxStats.yMin) * ratio;
                    return (
                      <g key={ratio}>
                        <line
                          x1={fPadL}
                          x2={fxW - fPadR}
                          y1={y}
                          y2={y}
                          stroke="#EFECE6"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={fxW - 2}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-stone-400 text-[10px] font-mono tabular-nums"
                        >
                          {formatNumber(val, 0)}
                        </text>
                      </g>
                    );
                  })}
                  <path
                    d={fxCoords
                      .map(
                        (pt, idx) =>
                          `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
                      )
                      .join(' ')}
                    fill="none"
                    stroke={fxStyle.stroke}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {fxCoords.map((pt) => (
                    <circle
                      key={pt.date}
                      cx={pt.x}
                      cy={pt.y}
                      r="3"
                      fill="#FFFFFF"
                      stroke={fxStyle.stroke}
                      strokeWidth="1.8"
                    />
                  ))}
                  {inspectedFx && (
                    <circle
                      cx={inspectedFx.x}
                      cy={inspectedFx.y}
                      r="4"
                      fill="#FFFFFF"
                      stroke={fxStyle.stroke}
                      strokeWidth="2.2"
                    />
                  )}
                  {fxCoords
                    .filter((_, idx) => {
                      const step = Math.max(1, Math.floor(fxCoords.length / 4));
                      return idx === 0 || idx === fxCoords.length - 1 || idx % step === 0;
                    })
                    .map((pt, idx, arr) => (
                      <text
                        key={`${pt.date}-${idx}`}
                        x={pt.x}
                        y={fxH - 4}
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
                <div className="h-36 flex items-center justify-center text-xs text-stone-500">
                  환율 추이 데이터를 표시할 수 없습니다.
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#F0EDE6]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-medium text-stone-700">실시간 환율 계산기</span>
              <span className="text-[11px] font-mono text-stone-400 tabular-nums">
                {fx.rate !== null ? `1 USD = ${formatNumber(fx.rate, 2)} KRW` : '환율 대기'}
              </span>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <label className="block">
                <span className="sr-only">미국 달러 금액</span>
                <div className="flex items-center border border-[#D6D1C7] rounded-lg px-3 py-2 bg-[#FAF9F6] focus-within:border-[#14213D]">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={displayedUsd}
                    disabled={fx.rate === null}
                    onChange={(e) => handleUsdChange(e.target.value)}
                    aria-label="달러 금액"
                    className="w-full bg-transparent text-sm font-mono font-medium text-[#1C1917] tabular-nums focus:outline-none disabled:opacity-50"
                  />
                  <span className="text-xs font-mono text-stone-500 ml-1.5 shrink-0">USD</span>
                </div>
              </label>
              <ArrowLeftRight className="w-4 h-4 text-stone-400 shrink-0" aria-hidden="true" />
              <label className="block">
                <span className="sr-only">한국 원화 금액</span>
                <div className="flex items-center border border-[#D6D1C7] rounded-lg px-3 py-2 bg-[#FAF9F6] focus-within:border-[#14213D]">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={displayedKrw}
                    disabled={fx.rate === null}
                    onChange={(e) => handleKrwChange(e.target.value)}
                    aria-label="원화 금액"
                    className="w-full bg-transparent text-sm font-mono font-medium text-[#1C1917] tabular-nums focus:outline-none disabled:opacity-50"
                  />
                  <span className="text-xs font-mono text-stone-500 ml-1.5 shrink-0">KRW</span>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
