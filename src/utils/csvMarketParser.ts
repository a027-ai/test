import type {
  BondYieldItem,
  BriefingPayload,
  ExchangeRateData,
  MarketIndexItem,
  NewsHeadlineItem,
  TimeSeriesPoint,
} from '../types/market.ts';

/**
 * State-machine CSV parser supporting:
 * - Quoted fields containing commas (e.g. "4,915.68" or news headlines)
 * - Escaped double-quotes ("") inside quoted fields
 * - CRLF (\r\n), LF (\n), CR (\r) line breaks
 * - UTF-8 BOM stripping
 */
export function parseCsvRows(rawCsv: string): string[][] {
  const text = rawCsv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        const next = text[i + 1];
        if (next === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function parseCsvNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === '-' ||
    trimmed.toUpperCase() === 'N/A' ||
    trimmed.startsWith('#')
  ) {
    return null;
  }
  const normalized = trimmed.replace(/[,\s%]/g, '');
  if (!normalized) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

function parseMetaDate(updatedAtRaw: string): {
  dateObj: Date;
  isoDate: string;
  prevIsoDate: string;
  briefingDateLabel: string;
  updatedAtLabel: string;
} {
  const cleaned = updatedAtRaw.trim();
  const match = cleaned.match(
    /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/,
  );

  let dateObj: Date;
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = match[4] ? Number(match[4]) : 9;
    const min = match[5] ? Number(match[5]) : 0;
    const isoStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00+09:00`;
    dateObj = new Date(isoStr);
  } else {
    const parsed = new Date(cleaned);
    dateObj = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);

  const prevDateObj = new Date(dateObj.getTime() - 24 * 60 * 60 * 1000);
  const prevIsoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(prevDateObj);

  const briefingDateLabel = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(dateObj);

  const updatedAtLabel =
    cleaned ||
    new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dateObj);

  return {
    dateObj,
    isoDate,
    prevIsoDate,
    briefingDateLabel,
    updatedAtLabel,
  };
}

function buildMiniSeries(
  price: number | null,
  change: number | null,
  prevDate: string,
  currDate: string,
  decimals = 2,
): TimeSeriesPoint[] {
  if (price === null) return [];
  const prevClose =
    change !== null
      ? Number((price - change).toFixed(decimals))
      : Number(price.toFixed(decimals));
  return [
    { date: prevDate, value: prevClose },
    { date: currDate, value: Number(price.toFixed(decimals)) },
  ];
}

interface RawCsvRecord {
  type: string;
  name: string;
  value: string;
  change: string;
  pct: string;
}

export function parseBriefingCsv(csvText: string): BriefingPayload {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error('CSV 데이터가 비어 있거나 올바른 형식이 아닙니다.');
  }

  const header = rows[0].map((col) => col.toLowerCase());
  const idxType = header.indexOf('type') >= 0 ? header.indexOf('type') : 0;
  const idxName = header.indexOf('name') >= 0 ? header.indexOf('name') : 1;
  const idxValue = header.indexOf('value') >= 0 ? header.indexOf('value') : 2;
  const idxChange = header.indexOf('change') >= 0 ? header.indexOf('change') : 3;
  const idxPct = header.indexOf('pct') >= 0 ? header.indexOf('pct') : 4;

  const records: RawCsvRecord[] = rows.slice(1).map((cols) => ({
    type: (cols[idxType] ?? '').trim().toLowerCase(),
    name: (cols[idxName] ?? '').trim(),
    value: (cols[idxValue] ?? '').trim(),
    change: (cols[idxChange] ?? '').trim(),
    pct: (cols[idxPct] ?? '').trim(),
  }));

  const metaUpdatedRow = records.find(
    (r) => r.type === 'meta' && r.name.toLowerCase() === 'updated_at',
  );
  const { dateObj, isoDate, prevIsoDate, briefingDateLabel, updatedAtLabel } =
    parseMetaDate(metaUpdatedRow?.value ?? '');

  const indexDefinitions: Array<{
    id: MarketIndexItem['id'];
    matchNames: string[];
    symbol: string;
    name: string;
    nameKo: string;
    region: 'KR' | 'US';
    exchange: string;
  }> = [
    {
      id: 'KOSPI',
      matchNames: ['kospi', '코스피'],
      symbol: '^KS11',
      name: 'KOSPI',
      nameKo: '코스피',
      region: 'KR',
      exchange: 'KRX · 한국거래소',
    },
    {
      id: 'KOSDAQ',
      matchNames: ['kosdaq', '코스닥'],
      symbol: '^KQ11',
      name: 'KOSDAQ',
      nameKo: '코스닥',
      region: 'KR',
      exchange: 'KRX · 코스닥시장',
    },
    {
      id: 'SP500',
      matchNames: ['s&p 500', 's&p500', 'sp500'],
      symbol: '^GSPC',
      name: 'S&P 500',
      nameKo: 'S&P 500',
      region: 'US',
      exchange: 'NYSE · 미국 증시',
    },
    {
      id: 'NASDAQ',
      matchNames: ['nasdaq', '나스닥'],
      symbol: '^IXIC',
      name: 'NASDAQ',
      nameKo: '나스닥 종합',
      region: 'US',
      exchange: 'NASDAQ · 미국 증시',
    },
  ];

  const indexRecords = records.filter((r) => r.type === 'index');
  const indices: MarketIndexItem[] = indexDefinitions.map((def) => {
    const matched = indexRecords.find((r) =>
      def.matchNames.includes(r.name.toLowerCase()),
    );
    const price = parseCsvNumber(matched?.value);
    const change = parseCsvNumber(matched?.change);
    const changePercent = parseCsvNumber(matched?.pct);
    const prevClose =
      price !== null && change !== null
        ? Number((price - change).toFixed(2))
        : null;

    return {
      id: def.id,
      symbol: def.symbol,
      name: def.name,
      nameKo: def.nameKo,
      region: def.region,
      exchange: def.exchange,
      unit: 'pt',
      price,
      change,
      changePercent,
      dayHigh: null,
      dayLow: null,
      prevClose,
      marketTime: updatedAtLabel,
      series: buildMiniSeries(price, change, prevIsoDate, isoDate, 2),
    };
  });

  const bondDefinitions: Array<{
    id: BondYieldItem['id'];
    matchNames: string[];
    symbol: string;
    name: string;
    maturity: string;
  }> = [
    {
      id: 'US10Y',
      matchNames: ['미 국채 10년물', '미국 국채 10년물', 'us10y', 'us 10y'],
      symbol: '^TNX',
      name: '미국 국채 10년물',
      maturity: '10Y Treasury Yield',
    },
    {
      id: 'US30Y',
      matchNames: ['미 국채 30년물', '미국 국채 30년물', 'us30y', 'us 30y'],
      symbol: '^TYX',
      name: '미국 국채 30년물',
      maturity: '30Y Treasury Yield',
    },
  ];

  const bondRecords = records.filter((r) => r.type === 'bond');
  const bondItems: BondYieldItem[] = bondDefinitions.map((def) => {
    const matched = bondRecords.find((r) =>
      def.matchNames.includes(r.name.toLowerCase()),
    );
    const yieldVal = parseCsvNumber(matched?.value);
    const changeVal = parseCsvNumber(matched?.change);
    const changePct = parseCsvNumber(matched?.pct);

    return {
      id: def.id,
      symbol: def.symbol,
      name: def.name,
      maturity: def.maturity,
      yield: yieldVal,
      change: changeVal,
      changeBp: changeVal !== null ? Number((changeVal * 100).toFixed(1)) : null,
      changePercent: changePct,
      marketTime: updatedAtLabel,
      series: buildMiniSeries(yieldVal, changeVal, prevIsoDate, isoDate, 3),
    };
  });

  const y10 = bondItems[0]?.yield ?? null;
  const y30 = bondItems[1]?.yield ?? null;
  const spreadBp =
    y10 !== null && y30 !== null ? Number(((y30 - y10) * 100).toFixed(1)) : null;

  const fxRecord = records.find((r) => r.type === 'fx');
  const fxRate = parseCsvNumber(fxRecord?.value);
  const fxChange = parseCsvNumber(fxRecord?.change);
  const fxPct = parseCsvNumber(fxRecord?.pct);

  const fx: ExchangeRateData = {
    pair: 'KRW/USD',
    nameKo: fxRecord?.name || '원/달러 환율',
    sourceName: 'Google Sheets 시황 피드',
    degreeCount: null,
    rate: fxRate,
    change: fxChange,
    changePercent: fxPct,
    marketTime: updatedAtLabel,
    series: buildMiniSeries(fxRate, fxChange, prevIsoDate, isoDate, 2),
  };

  const newsRecords = records.filter((r) => r.type === 'news').slice(0, 5);
  const news: NewsHeadlineItem[] = newsRecords
    .filter((r) => r.name.length > 0 && r.value.length > 0)
    .map((r, index) => ({
      rank: index + 1,
      title: r.name,
      press: r.change || '네이버 경제',
      lede: r.pct || '',
      url: r.value,
    }));

  return {
    fetchedAt: dateObj.toISOString(),
    updatedAtLabel,
    briefingDateLabel,
    indices,
    bonds: {
      items: bondItems,
      spreadBp,
    },
    fx,
    news,
    isFallback: false,
  };
}
