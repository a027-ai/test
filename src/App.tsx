import { useCallback, useEffect, useState } from 'react';
import { BondsAndFxSection } from './components/BondsAndFxSection.tsx';
import { BriefingSkeleton } from './components/BriefingSkeleton.tsx';
import { EconomyNewsSection } from './components/EconomyNewsSection.tsx';
import { Header } from './components/Header.tsx';
import { HeroMasthead } from './components/HeroMasthead.tsx';
import { MajorIndicesSection } from './components/MajorIndicesSection.tsx';
import type {
  BriefingPayload,
  ChartTimeframe,
  MarketRegionFilter,
} from './types/market.ts';

export default function App() {
  const [data, setData] = useState<BriefingPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<ChartTimeframe>('1M');
  const [regionFilter, setRegionFilter] = useState<MarketRegionFilter>('ALL');

  const fetchBriefing = useCallback(async (forceRefresh = false) => {
    try {
      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const endpoint = forceRefresh ? '/api/briefing?refresh=1' : '/api/briefing';
      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = (await response.json()) as BriefingPayload;
      setData(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? '시황 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'
          : '알 수 없는 오류가 발생했습니다.',
      );
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchBriefing(false);
  }, [fetchBriefing]);

  const handleRefresh = () => {
    void fetchBriefing(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F5] text-[#1C1917]">
      <Header isRefreshing={isRefreshing} onRefresh={handleRefresh} />

      <main className="flex-1">
        {loading && !data ? (
          <BriefingSkeleton />
        ) : error && !data ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-20">
            <div className="max-w-lg mx-auto p-8 bg-white border border-[#E4E0D8] rounded-xl text-center">
              <h1 className="font-serif text-xl font-bold text-[#1C1917]">
                시황 데이터 연결 지연
              </h1>
              <p className="mt-2 text-sm text-stone-600">{error}</p>
              <button
                type="button"
                onClick={handleRefresh}
                className="mt-5 px-5 py-2.5 text-xs font-medium text-white bg-[#14213D] rounded-lg hover:bg-[#1E3158] transition-colors cursor-pointer"
              >
                다시 불러오기
              </button>
            </div>
          </div>
        ) : data ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <HeroMasthead
              data={data}
              timeframe={timeframe}
              onTimeframeChange={setTimeframe}
              regionFilter={regionFilter}
              onRegionFilterChange={setRegionFilter}
            />

            <MajorIndicesSection
              indices={data.indices}
              timeframe={timeframe}
              regionFilter={regionFilter}
            />

            <BondsAndFxSection
              bonds={data.bonds}
              fx={data.fx}
              timeframe={timeframe}
            />

            <EconomyNewsSection news={data.news} />
          </div>
        ) : null}
      </main>

      <footer className="border-t border-[#E4E0D8] bg-[#F4F2EC]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500">
          <div>
            <span className="font-serif font-semibold text-[#1C1917]">서울마켓브리프</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>한국거래소 · 미 증시 및 국채 · 하나은행 고시 · 네이버 경제 헤드라인</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#indices" className="hover:text-[#1C1917] transition-colors">
              주요지수
            </a>
            <a href="#yields" className="hover:text-[#1C1917] transition-colors">
              채권금리
            </a>
            <a href="#fx" className="hover:text-[#1C1917] transition-colors">
              환율
            </a>
            <a href="#news" className="hover:text-[#1C1917] transition-colors">
              경제뉴스
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
