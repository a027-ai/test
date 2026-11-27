import { ArrowUpRight } from 'lucide-react';
import type { NewsHeadlineItem } from '../types/market.ts';

interface EconomyNewsSectionProps {
  news: NewsHeadlineItem[];
}

export function EconomyNewsSection({ news }: EconomyNewsSectionProps) {
  return (
    <section id="news" className="py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <p className="text-xs font-medium text-stone-500">
            네이버 경제 섹션 헤드라인 · 5선
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
            주요 경제 뉴스
          </h2>
        </div>
        <a
          href="https://news.naver.com/section/101"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-[#1C1917] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
        >
          <span>네이버 경제 전체 보기</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>

      {news.length > 0 ? (
        <div className="bg-white border border-[#E4E0D8] rounded-xl divide-y divide-[#EFECE6]">
          {news.slice(0, 5).map((item) => (
            <article
              key={`${item.rank}-${item.url}`}
              className="group p-5 sm:p-6 transition-colors duration-150 hover:bg-[#FAF9F6]"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-start gap-4 sm:gap-6 min-w-0">
                  <span className="font-mono text-sm font-semibold text-stone-400 tabular-nums pt-0.5 shrink-0">
                    {String(item.rank).padStart(2, '0')}
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-stone-500">
                      <span className="font-medium text-stone-700">{item.press}</span>
                      <span aria-hidden="true">·</span>
                      <span>네이버 경제 헤드라인</span>
                    </div>

                    <h3 className="mt-1.5 font-serif text-lg sm:text-[19px] font-semibold leading-snug text-[#1C1917]">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline underline-offset-4 decoration-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D]"
                      >
                        {item.title}
                      </a>
                    </h3>

                    {item.lede && (
                      <p className="mt-2 text-sm leading-relaxed text-stone-600 line-clamp-2 max-w-3xl">
                        {item.lede}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pl-8 md:pl-0 shrink-0 self-start md:self-center">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#1C1917] border border-[#D6D1C7] rounded-lg bg-white hover:border-[#14213D] hover:bg-[#14213D] hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D]"
                  >
                    <span>원문 보기</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="p-8 bg-white border border-[#E4E0D8] rounded-xl text-center">
          <p className="font-serif text-base font-semibold text-[#1C1917]">
            등록된 경제 뉴스 헤드라인이 없습니다
          </p>
          <p className="mt-1.5 text-sm text-stone-600">
            CSV 시트에 <code className="font-mono text-xs bg-[#F4F2EC] px-1.5 py-0.5 rounded">type: news</code>{' '}
            행을 추가하면 주요 경제 뉴스 5선과 원문 링크가 이곳에 표시됩니다.
          </p>
          <a
            href="https://news.naver.com/section/101"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#1C1917] border border-[#D6D1C7] rounded-lg hover:border-[#14213D] hover:bg-[#14213D] hover:text-white transition-colors"
          >
            <span>네이버 경제 섹션 바로가기</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </section>
  );
}
