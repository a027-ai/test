export type ChartTimeframe = '1W' | '1M' | '3M';
export type MarketRegionFilter = 'ALL' | 'KR' | 'US';

export interface TimeSeriesPoint {
  date: string;
  value: number;
}

export interface MarketIndexItem {
  id: 'KOSPI' | 'KOSDAQ' | 'SP500' | 'NASDAQ';
  symbol: string;
  name: string;
  nameKo: string;
  region: 'KR' | 'US';
  exchange: string;
  unit: string;
  price: number;
  change: number;
  changePercent: number;
  dayHigh: number | null;
  dayLow: number | null;
  prevClose: number | null;
  marketTime: string;
  series: TimeSeriesPoint[];
}

export interface BondYieldItem {
  id: 'US10Y' | 'US30Y';
  symbol: string;
  name: string;
  maturity: string;
  yield: number;
  change: number;
  changeBp: number;
  changePercent: number;
  marketTime: string;
  series: TimeSeriesPoint[];
}

export interface ExchangeRateData {
  pair: string;
  nameKo: string;
  sourceName: string;
  degreeCount: number | null;
  rate: number;
  change: number;
  changePercent: number;
  marketTime: string;
  series: TimeSeriesPoint[];
}

export interface NewsHeadlineItem {
  rank: number;
  title: string;
  press: string;
  lede: string;
  url: string;
}

export interface BriefingPayload {
  fetchedAt: string;
  briefingDateLabel: string;
  indices: MarketIndexItem[];
  bonds: {
    items: BondYieldItem[];
    spreadBp: number;
  };
  fx: ExchangeRateData;
  news: NewsHeadlineItem[];
  isFallback: boolean;
}
