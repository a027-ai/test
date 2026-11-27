import { useState } from 'react';
import type { BriefingPayload, ChartTimeframe, MarketRegionFilter } from '../types/market.ts';
import { formatNumber, formatSignedPercent } from '../utils/formatters.ts';

interface HeroMastheadProps {
  data: BriefingPayload;
  timeframe: ChartTimeframe;
  onTimeframeChange: (tf: ChartTimeframe) => void;
  regionFilter: MarketRegionFilter;
  onRegionFilterChange: (region: MarketRegionFilter) => void;
}

const TIMEFRAMES: Array<{ value: ChartTimeframe; label: string }> = [
  { value: '1W', label: '1주' },
  { value: '1M', label: '1개월' },
  { value: '3M', label: '3개월' },
];

const REGIONS: Array<{ value: MarketRegionFilter; label: string }> = [
  { value: 'ALL', label: '전체 지수' },
  { value: 'KR', label: '한국 증시' },
  { value: 'US', label: '미국 증시' },
];

export function HeroMasthead({
  data,
  timeframe,
  onTimeframeChange,
  regionFilter,
  onRegionFilterChange,
}: HeroMastheadProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const kospi = data.indices.find((i) => i.id === 'KOSPI');
  const sp500 = data.indices.find((i) => i.id === 'SP500');
  const us10y = data.bonds.items.find((b) => b.id === 'US10Y');
  const fx = data.fx;

  const kospiSummary =
    kospi && kospi.price !== null
      ? `코스피 ${formatNumber(kospi.price, 2)}${
          kospi.changePercent !== null ? ` (${formatSignedPercent(kospi.changePercent)})` : ''
        }`
      : '코스피 데이터 대기';

  const sp500Summary =
    sp500 && sp500.price !== null
      ? `S&P 500 ${formatNumber(sp500.price, 2)}${
          sp500.changePercent !== null ? ` (${formatSignedPercent(sp500.changePercent)})` : ''
        }`
      : 'S&P 500 데이터 대기';

  const bondSummary =
    us10y && us10y.yield !== null
      ? `미 국채 10년물 ${us10y.yield.toFixed(2)}%`
      : '미 국채 금리 데이터 대기';

  const fxSummary =
    fx.rate !== null
      ? `원/달러 ${formatNumber(fx.rate, 2)}원`
      : '원/달러 환율 데이터 대기';

  return (
    <section id="top" className="pt-8 pb-10 border-b border-[#E4E0D8]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-stone-500 tracking-wide">
              <span>{data.briefingDateLabel}</span>
              <span aria-hidden="true">·</span>
              <span>일일 증시 시황 브리핑</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">기준 {data.updatedAtLabel}</span>
            </div>

            <h1 className="mt-3 font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.22] tracking-tight text-[#1C1917] text-balance">
              국내외 주요 증시·국채 금리·환율 및 핵심 경제 뉴스 브리핑
            </h1>

            <p className="mt-4 text-[15px] sm:text-base leading-relaxed text-stone-600 max-w-2xl">
              금일 장세 요약 —{' '}
              <span className="font-medium text-[#1C1917] tabular-nums">{kospiSummary}</span>,{' '}
              <span className="font-medium text-[#1C1917] tabular-nums">{sp500Summary}</span>,{' '}
              <span className="font-medium text-[#1C1917] tabular-nums">{bondSummary}</span>,{' '}
              <span className="font-medium text-[#1C1917] tabular-nums">{fxSummary}</span> 수준에서
              형성되고 있습니다.
            </p>
          </div>

          <div className="pt-4 border-t border-[#E4E0D8] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-stone-500">조회 구간</span>
              <div
                role="group"
                aria-label="차트 조회 기간 선택"
                className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg"
              >
                {TIMEFRAMES.map((item) => {
                  const active = timeframe === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => onTimeframeChange(item.value)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14213D] ${
                        active
                          ? 'bg-white text-[#1C1917] shadow-xs'
                          : 'text-stone-600 hover:text-[#1C1917]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-stone-500">증시 필터</span>
              <div
                role="group"
                aria-label="증시 권역 필터"
                className="inline-flex items-center p-1 bg-[#EFECE6] rounded-lg"
              >
                {REGIONS.map((item) => {
                  const active = regionFilter === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => onRegionFilterChange(item.value)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14213D] ${
                        active
                          ? 'bg-white text-[#1C1917] shadow-xs'
                          : 'text-stone-600 hover:text-[#1C1917]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col">
          <figure className="flex-1 flex flex-col">
            <div className="relative flex-1 min-h-[220px] lg:min-h-[260px] rounded-xl overflow-hidden border border-[#E4E0D8] bg-[#ECE8DF]">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/hero_financial_skyline_1795762647589.jpg"
                  alt="서울 여의도 금융중심지 마천루의 아침 전경"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full lg:h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#EAE6DC] to-[#DCD6C8]">
                  <span className="font-serif text-lg font-semibold text-[#1C1917]">
                    서울마켓브리프
                  </span>
                  <span className="mt-1 text-xs text-stone-600">
                    한국 · 미국 증시 및 거시지표 일일 리포트
                  </span>
                </div>
              )}
            </div>
            <figcaption className="mt-2 text-xs text-stone-500 font-serif italic">
              Fig. 1 — 서울 여의도 금융지구 전경 · Daily Market Briefing Edition
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
