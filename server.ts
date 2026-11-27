import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  BondYieldItem,
  BriefingPayload,
  ExchangeRateData,
  MarketIndexItem,
  NewsHeadlineItem,
  TimeSeriesPoint,
} from './src/types/market.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  timestamp: number;
  payload: BriefingPayload;
}

let cachedBriefing: CacheEntry | null = null;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, ' ')
    .trim();
}

function formatKstDateLabel(date: Date): string {
  const formatter = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  return formatter.format(date);
}

function formatIsoDate(unixSec: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(unixSec * 1000));
  } catch {
    return new Date(unixSec * 1000).toISOString().slice(0, 10);
  }
}

function formatLocalTimestamp(unixSec: number | undefined, timeZone: string): string {
  if (!unixSec) return '';
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone,
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(unixSec * 1000));
  } catch {
    return '';
  }
}

interface YahooChartMeta {
  regularMarketPrice?: number;
  fulldayPrice?: number;
  fulldayChange?: number;
  fulldayChangePercent?: number;
  regularMarketChangePercent?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketTime?: number;
  exchangeTimezoneName?: string;
}

interface YahooChartResult {
  meta: YahooChartMeta;
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      close?: Array<number | null>;
    }>;
  };
}

async function fetchYahooChart(symbol: string): Promise<YahooChartResult> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=3mo`;
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Yahoo Finance HTTP ${response.status} for ${symbol}`);
  }
  const json = (await response.json()) as {
    chart?: { result?: YahooChartResult[] };
  };
  const result = json.chart?.result?.[0];
  if (!result || !result.meta) {
    throw new Error(`Missing chart payload for ${symbol}`);
  }
  return result;
}

function extractSeries(result: YahooChartResult, timeZone: string): TimeSeriesPoint[] {
  const timestamps = result.timestamp ?? [];
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const points: TimeSeriesPoint[] = [];

  for (let i = 0; i < timestamps.length; i += 1) {
    const ts = timestamps[i];
    const closeVal = closes[i];
    if (typeof ts === 'number' && typeof closeVal === 'number' && Number.isFinite(closeVal)) {
      points.push({
        date: formatIsoDate(ts, timeZone),
        value: Number(closeVal.toFixed(4)),
      });
    }
  }
  return points;
}

function deriveChange(result: YahooChartResult, series: TimeSeriesPoint[]) {
  const meta = result.meta;
  const price = meta.regularMarketPrice ?? meta.fulldayPrice ?? series.at(-1)?.value ?? 0;

  let prevClose: number | null = null;
  if (series.length >= 2) {
    const lastSeriesVal = series[series.length - 1].value;
    if (Math.abs(lastSeriesVal - price) < Math.max(0.01, price * 0.0005)) {
      prevClose = series[series.length - 2].value;
    } else {
      prevClose = lastSeriesVal;
    }
  }

  const change =
    typeof meta.fulldayChange === 'number'
      ? meta.fulldayChange
      : prevClose !== null
        ? price - prevClose
        : 0;

  const changePercent =
    typeof meta.fulldayChangePercent === 'number'
      ? meta.fulldayChangePercent
      : typeof meta.regularMarketChangePercent === 'number'
        ? meta.regularMarketChangePercent
        : prevClose && prevClose !== 0
          ? (change / prevClose) * 100
          : 0;

  return { price, prevClose, change, changePercent };
}

async function fetchNaverFx(): Promise<{
  rate: number;
  change: number;
  changePercent: number;
  sourceName: string;
  degreeCount: number | null;
  marketTime: string;
}> {
  const url =
    'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=exchange&reutersCode=FX_USDKRW';
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Naver FX HTTP ${response.status}`);
  }
  const json = (await response.json()) as {
    isSuccess?: boolean;
    result?: {
      closePrice?: string;
      fluctuations?: string;
      fluctuationsRatio?: string;
      degreeCount?: number;
      localTradedAt?: string;
      stockExchangeType?: { nameKor?: string };
    };
  };
  const r = json.result;
  if (!r || !r.closePrice) {
    throw new Error('Invalid Naver FX response');
  }
  const rate = Number(r.closePrice.replace(/,/g, ''));
  const change = Number((r.fluctuations ?? '0').replace(/,/g, ''));
  const changePercent = Number((r.fluctuationsRatio ?? '0').replace(/,/g, ''));

  let marketTime = '';
  if (r.localTradedAt) {
    const dt = new Date(r.localTradedAt);
    if (!Number.isNaN(dt.getTime())) {
      marketTime = new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(dt);
    }
  }

  return {
    rate,
    change,
    changePercent,
    sourceName: r.stockExchangeType?.nameKor ? `${r.stockExchangeType.nameKor} 고시` : '하나은행 고시',
    degreeCount: typeof r.degreeCount === 'number' ? r.degreeCount : null,
    marketTime,
  };
}

async function fetchNaverEconomyNews(): Promise<NewsHeadlineItem[]> {
  const response = await fetch('https://news.naver.com/section/101', {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'ko-KR,ko;q=0.9',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`Naver News HTTP ${response.status}`);
  }
  const html = await response.text();
  const headlineBlock =
    html.split('class="section_component as_section_headline')[1]?.split('class="section_component')[0] ??
    html;

  const items = [...headlineBlock.matchAll(/<li class="sa_item[^"]*"[\s\S]*?<\/li>/g)];
  const parsed: NewsHeadlineItem[] = [];
  const seenUrls = new Set<string>();

  for (const match of items) {
    if (parsed.length >= 5) break;
    const block = match[0];
    const url = block.match(/href="(https:\/\/n\.news\.naver\.com\/mnews\/article\/[^"]+)"/)?.[1];
    const rawTitle = block.match(/class="sa_text_strong">([\s\S]*?)<\/strong>/)?.[1];
    const rawLede = block.match(/class="sa_text_lede">([\s\S]*?)<\/div>/)?.[1] ?? '';
    const rawPress = block.match(/class="sa_text_press">([\s\S]*?)<\/div>/)?.[1] ?? '네이버 경제';

    if (!url || !rawTitle || seenUrls.has(url)) continue;
    seenUrls.add(url);

    const title = decodeHtmlEntities(rawTitle.replace(/<[^>]+>/g, ''));
    const lede = decodeHtmlEntities(rawLede.replace(/<[^>]+>/g, ''));
    const press = decodeHtmlEntities(rawPress.replace(/<[^>]+>/g, ''));

    if (!title) continue;
    parsed.push({
      rank: parsed.length + 1,
      title,
      press,
      lede,
      url,
    });
  }

  if (parsed.length < 5) {
    throw new Error(`Only extracted ${parsed.length} headlines from Naver Economy`);
  }
  return parsed;
}

function buildFallbackPayload(): BriefingPayload {
  const now = new Date();
  const sampleDates = ['11-20', '11-21', '11-24', '11-25', '11-26', '11-27'].map(
    (d) => `${now.getUTCFullYear()}-${d}`,
  );
  const makeSeries = (vals: number[]): TimeSeriesPoint[] =>
    vals.map((value, idx) => ({ date: sampleDates[idx] ?? `2026-11-${20 + idx}`, value }));

  return {
    fetchedAt: now.toISOString(),
    briefingDateLabel: formatKstDateLabel(now),
    indices: [
      {
        id: 'KOSPI',
        symbol: '^KS11',
        name: 'KOSPI',
        nameKo: '코스피',
        region: 'KR',
        exchange: 'KRX · 한국거래소',
        unit: 'pt',
        price: 4915.68,
        change: 204.47,
        changePercent: 4.34,
        dayHigh: 4922.94,
        dayLow: 4682.43,
        prevClose: 4711.21,
        marketTime: '11. 27. 15:30',
        series: makeSeries([4620.12, 4645.8, 4680.4, 4697.51, 4711.21, 4915.68]),
      },
      {
        id: 'KOSDAQ',
        symbol: '^KQ11',
        name: 'KOSDAQ',
        nameKo: '코스닥',
        region: 'KR',
        exchange: 'KRX · 코스닥시장',
        unit: 'pt',
        price: 708.99,
        change: 12.14,
        changePercent: 1.74,
        dayHigh: 712.3,
        dayLow: 698.1,
        prevClose: 696.85,
        marketTime: '11. 27. 15:30',
        series: makeSeries([689.2, 691.5, 694.8, 695.1, 696.85, 708.99]),
      },
      {
        id: 'SP500',
        symbol: '^GSPC',
        name: 'S&P 500',
        nameKo: 'S&P 500',
        region: 'US',
        exchange: 'NYSE · 미국 증시',
        unit: 'pt',
        price: 7182.78,
        change: 34.12,
        changePercent: 0.48,
        dayHigh: 7195.4,
        dayLow: 7142.1,
        prevClose: 7148.66,
        marketTime: '11. 26. 16:00',
        series: makeSeries([7090.1, 7112.4, 7128.0, 7140.2, 7148.66, 7182.78]),
      },
      {
        id: 'NASDAQ',
        symbol: '^IXIC',
        name: 'NASDAQ',
        nameKo: '나스닥 종합',
        region: 'US',
        exchange: 'NASDAQ · 미국 증시',
        unit: 'pt',
        price: 23585.8,
        change: 128.45,
        changePercent: 0.55,
        dayHigh: 23620.0,
        dayLow: 23410.5,
        prevClose: 23457.35,
        marketTime: '11. 26. 16:00',
        series: makeSeries([23180.4, 23240.1, 23315.8, 23390.2, 23457.35, 23585.8]),
      },
    ],
    bonds: {
      items: [
        {
          id: 'US10Y',
          symbol: '^TNX',
          name: '미국 국채 10년물',
          maturity: '10Y Treasury Yield',
          yield: 4.848,
          change: -0.056,
          changeBp: -5.6,
          changePercent: -1.14,
          marketTime: '11. 26. 15:00',
          series: makeSeries([4.93, 4.91, 4.89, 4.91, 4.904, 4.848]),
        },
        {
          id: 'US30Y',
          symbol: '^TYX',
          name: '미국 국채 30년물',
          maturity: '30Y Treasury Yield',
          yield: 5.235,
          change: -0.032,
          changeBp: -3.2,
          changePercent: -0.61,
          marketTime: '11. 26. 15:00',
          series: makeSeries([5.29, 5.28, 5.26, 5.27, 5.267, 5.235]),
        },
      ],
      spreadBp: 38.7,
    },
    fx: {
      pair: 'KRW/USD',
      nameKo: '원/달러 환율',
      sourceName: '하나은행 고시',
      degreeCount: 474,
      rate: 1337.3,
      change: -6.7,
      changePercent: -0.5,
      marketTime: '11. 27. 15:55',
      series: makeSeries([1352.1, 1349.4, 1346.8, 1345.2, 1344.0, 1337.3]),
    },
    news: [
      {
        rank: 1,
        title: '네이버 경제 주요 뉴스 연결 대기 중',
        press: '네이버 경제',
        lede: '실시간 뉴스 피드를 불러오는 중 일시적 지연이 발생했습니다. 새로고침으로 최신 헤드라인을 확인하세요.',
        url: 'https://news.naver.com/section/101',
      },
    ],
    isFallback: true,
  };
}

async function buildLiveBriefing(): Promise<BriefingPayload> {
  const fallback = buildFallbackPayload();
  let usedFallback = false;

  const [
    kospiRes,
    kosdaqRes,
    sp500Res,
    nasdaqRes,
    us10yRes,
    us30yRes,
    fxYahooRes,
    naverFxRes,
    newsRes,
  ] = await Promise.allSettled([
    fetchYahooChart('^KS11'),
    fetchYahooChart('^KQ11'),
    fetchYahooChart('^GSPC'),
    fetchYahooChart('^IXIC'),
    fetchYahooChart('^TNX'),
    fetchYahooChart('^TYX'),
    fetchYahooChart('KRW=X'),
    fetchNaverFx(),
    fetchNaverEconomyNews(),
  ]);

  const indexSpecs: Array<{
    id: MarketIndexItem['id'];
    symbol: string;
    name: string;
    nameKo: string;
    region: 'KR' | 'US';
    exchange: string;
    tz: string;
    res: PromiseSettledResult<YahooChartResult>;
  }> = [
    {
      id: 'KOSPI',
      symbol: '^KS11',
      name: 'KOSPI',
      nameKo: '코스피',
      region: 'KR',
      exchange: 'KRX · 한국거래소',
      tz: 'Asia/Seoul',
      res: kospiRes,
    },
    {
      id: 'KOSDAQ',
      symbol: '^KQ11',
      name: 'KOSDAQ',
      nameKo: '코스닥',
      region: 'KR',
      exchange: 'KRX · 코스닥시장',
      tz: 'Asia/Seoul',
      res: kosdaqRes,
    },
    {
      id: 'SP500',
      symbol: '^GSPC',
      name: 'S&P 500',
      nameKo: 'S&P 500',
      region: 'US',
      exchange: 'NYSE · 미국 증시',
      tz: 'America/New_York',
      res: sp500Res,
    },
    {
      id: 'NASDAQ',
      symbol: '^IXIC',
      name: 'NASDAQ',
      nameKo: '나스닥 종합',
      region: 'US',
      exchange: 'NASDAQ · 미국 증시',
      tz: 'America/New_York',
      res: nasdaqRes,
    },
  ];

  const indices: MarketIndexItem[] = indexSpecs.map((spec, idx) => {
    if (spec.res.status !== 'fulfilled') {
      usedFallback = true;
      return fallback.indices[idx];
    }
    const result = spec.res.value;
    const tz = result.meta.exchangeTimezoneName ?? spec.tz;
    const series = extractSeries(result, tz);
    const { price, prevClose, change, changePercent } = deriveChange(result, series);
    return {
      id: spec.id,
      symbol: spec.symbol,
      name: spec.name,
      nameKo: spec.nameKo,
      region: spec.region,
      exchange: spec.exchange,
      unit: 'pt',
      price: Number(price.toFixed(2)),
      change: Number(change.toFixed(2)),
      changePercent: Number(changePercent.toFixed(2)),
      dayHigh:
        typeof result.meta.regularMarketDayHigh === 'number'
          ? Number(result.meta.regularMarketDayHigh.toFixed(2))
          : null,
      dayLow:
        typeof result.meta.regularMarketDayLow === 'number'
          ? Number(result.meta.regularMarketDayLow.toFixed(2))
          : null,
      prevClose: prevClose !== null ? Number(prevClose.toFixed(2)) : null,
      marketTime: formatLocalTimestamp(result.meta.regularMarketTime, tz),
      series,
    };
  });

  const bondSpecs: Array<{
    id: BondYieldItem['id'];
    symbol: string;
    name: string;
    maturity: string;
    res: PromiseSettledResult<YahooChartResult>;
  }> = [
    {
      id: 'US10Y',
      symbol: '^TNX',
      name: '미국 국채 10년물',
      maturity: '10Y Treasury Yield',
      res: us10yRes,
    },
    {
      id: 'US30Y',
      symbol: '^TYX',
      name: '미국 국채 30년물',
      maturity: '30Y Treasury Yield',
      res: us30yRes,
    },
  ];

  const bondItems: BondYieldItem[] = bondSpecs.map((spec, idx) => {
    if (spec.res.status !== 'fulfilled') {
      usedFallback = true;
      return fallback.bonds.items[idx];
    }
    const result = spec.res.value;
    const tz = result.meta.exchangeTimezoneName ?? 'America/New_York';
    const series = extractSeries(result, tz);
    const { price, change, changePercent } = deriveChange(result, series);
    return {
      id: spec.id,
      symbol: spec.symbol,
      name: spec.name,
      maturity: spec.maturity,
      yield: Number(price.toFixed(3)),
      change: Number(change.toFixed(3)),
      changeBp: Number((change * 100).toFixed(1)),
      changePercent: Number(changePercent.toFixed(2)),
      marketTime: formatLocalTimestamp(result.meta.regularMarketTime, tz),
      series,
    };
  });

  const spreadBp = Number(((bondItems[1].yield - bondItems[0].yield) * 100).toFixed(1));

  let fx: ExchangeRateData = fallback.fx;
  const fxSeries =
    fxYahooRes.status === 'fulfilled' ? extractSeries(fxYahooRes.value, 'Asia/Seoul') : [];

  if (naverFxRes.status === 'fulfilled') {
    const nfx = naverFxRes.value;
    const series = fxSeries.length > 0 ? fxSeries : fallback.fx.series;
    fx = {
      pair: 'KRW/USD',
      nameKo: '원/달러 환율',
      sourceName: nfx.sourceName,
      degreeCount: nfx.degreeCount,
      rate: Number(nfx.rate.toFixed(2)),
      change: Number(nfx.change.toFixed(2)),
      changePercent: Number(nfx.changePercent.toFixed(2)),
      marketTime: nfx.marketTime,
      series,
    };
  } else if (fxYahooRes.status === 'fulfilled') {
    const derived = deriveChange(fxYahooRes.value, fxSeries);
    fx = {
      pair: 'KRW/USD',
      nameKo: '원/달러 환율',
      sourceName: '국제 외환시장',
      degreeCount: null,
      rate: Number(derived.price.toFixed(2)),
      change: Number(derived.change.toFixed(2)),
      changePercent: Number(derived.changePercent.toFixed(2)),
      marketTime: formatLocalTimestamp(fxYahooRes.value.meta.regularMarketTime, 'Asia/Seoul'),
      series: fxSeries,
    };
  } else {
    usedFallback = true;
  }

  let news: NewsHeadlineItem[];
  if (newsRes.status === 'fulfilled') {
    news = newsRes.value;
  } else {
    usedFallback = true;
    news = fallback.news;
  }

  const now = new Date();
  return {
    fetchedAt: now.toISOString(),
    briefingDateLabel: formatKstDateLabel(now),
    indices,
    bonds: {
      items: bondItems,
      spreadBp,
    },
    fx,
    news,
    isFallback: usedFallback,
  };
}

async function startServer() {
  const app = express();

  app.get('/api/briefing', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      if (
        !forceRefresh &&
        cachedBriefing &&
        Date.now() - cachedBriefing.timestamp < CACHE_TTL_MS
      ) {
        res.json(cachedBriefing.payload);
        return;
      }

      const payload = await buildLiveBriefing();
      cachedBriefing = {
        timestamp: Date.now(),
        payload,
      };
      res.json(payload);
    } catch (error) {
      console.error('Briefing API error:', error);
      res.status(500).json({ error: '시황 데이터를 불러오는 데 실패했습니다.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const htmlPath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(htmlPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
