import { safeNum } from './insights.js';
import { FALLBACK_SNAPSHOT } from '../data/fallback-snapshot.js';

const GT_PUBLIC_BASE = 'https://api.geckoterminal.com/api/v2';
const CG_PUBLIC_BASE = 'https://api.coingecko.com/api/v3';
const CG_PRO_BASE = 'https://pro-api.coingecko.com/api/v3';

const CACHE_KEY_PREFIX = 'atlas_live_v1_';
const CACHE_TTL_MS = 90_000;

function readSessionCache(key) {
  try {
    const store = typeof localStorage !== 'undefined' ? localStorage : typeof sessionStorage !== 'undefined' ? sessionStorage : null;
    if (!store) return null;
    const raw = store.getItem(CACHE_KEY_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSessionCache(key, data) {
  try {
    const store = typeof localStorage !== 'undefined' ? localStorage : typeof sessionStorage !== 'undefined' ? sessionStorage : null;
    if (!store) return;
    store.setItem(CACHE_KEY_PREFIX + key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedApiConfig() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const apiKey = (sessionStorage.getItem('atlas_cg_api_key') || '').trim();
      const tier = (sessionStorage.getItem('atlas_cg_api_tier') || 'pro').trim();
      return { apiKey, tier };
    }
  } catch {
    // Node CLI or restricted iframe
  }
  return { apiKey: '', tier: 'demo' };
}

export function saveApiConfig({ apiKey = '', tier = 'pro' } = {}) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (apiKey.trim()) {
      sessionStorage.setItem('atlas_cg_api_key', apiKey.trim());
      sessionStorage.setItem('atlas_cg_api_tier', tier);
    } else {
      sessionStorage.removeItem('atlas_cg_api_key');
    }
  } catch {
    // Ignore
  }
}

function resolveEndpoints(apiConfig = {}) {
  const apiKey = (apiConfig.apiKey || '').trim();
  const tier = (apiConfig.tier || 'demo').toLowerCase();

  if (apiKey && tier === 'pro') {
    return {
      mode: 'CoinGecko Pro API',
      cgBase: CG_PRO_BASE,
      onchainBase: `${CG_PRO_BASE}/onchain`,
      cgHeaders: { accept: 'application/json', 'x-cg-pro-api-key': apiKey },
      onchainHeaders: { accept: 'application/json', 'x-cg-pro-api-key': apiKey },
    };
  }

  if (apiKey) {
    return {
      mode: 'CoinGecko Demo Key + Onchain',
      cgBase: CG_PUBLIC_BASE,
      onchainBase: GT_PUBLIC_BASE,
      cgHeaders: { accept: 'application/json', 'x-cg-demo-api-key': apiKey },
      onchainHeaders: { accept: 'application/json;version=20230203' },
    };
  }

  return {
    mode: 'CoinGecko Public v3 + Onchain v2',
    cgBase: CG_PUBLIC_BASE,
    onchainBase: GT_PUBLIC_BASE,
    cgHeaders: { accept: 'application/json' },
    onchainHeaders: { accept: 'application/json;version=20230203' },
  };
}

async function fetchJson(url, headers = {}, timeoutMs = 10_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Normalizes a JSON:API pool list payload from CoinGecko Onchain / GeckoTerminal.
 */
export function normalizePoolPayload(payload, sourceTag = 'trending') {
  const data = Array.isArray(payload?.data)
    ? payload.data
    : payload?.data
      ? [payload.data]
      : [];
  const included = Array.isArray(payload?.included) ? payload.included : [];

  const incMap = new Map();
  for (const item of included) {
    if (item?.id) incMap.set(item.id, item);
  }

  return data.map((entry) => {
    const attr = entry.attributes || {};
    const rel = entry.relationships || {};
    const baseTokenId = rel.base_token?.data?.id || '';
    const quoteTokenId = rel.quote_token?.data?.id || '';
    const dexId = rel.dex?.data?.id || '';

    const baseTok = incMap.get(baseTokenId)?.attributes || {};
    const dexAttr = incMap.get(dexId)?.attributes || {};

    const baseMint =
      baseTok.address || (baseTokenId.startsWith('solana_') ? baseTokenId.slice(7) : '');
    const quoteMint = quoteTokenId.startsWith('solana_') ? quoteTokenId.slice(7) : '';

    const txH24 = attr.transactions?.h24 || {};
    const chg = attr.price_change_percentage || {};
    const vol = attr.volume_usd || {};

    return {
      address: attr.address || '',
      name: attr.name || 'UNKNOWN / SOL',
      sourceTag,
      dexId: dexId || 'solana-dex',
      dexName: dexAttr.name || dexId || 'Solana DEX',
      baseMint,
      quoteMint,
      baseSymbol: baseTok.symbol || (attr.name || '').split('/')[0]?.trim() || 'TOKEN',
      baseName: baseTok.name || '',
      baseImageUrl: baseTok.image_url !== 'missing.png' ? baseTok.image_url || '' : '',
      coingeckoCoinId: baseTok.coingecko_coin_id || '',
      priceUsd: safeNum(attr.base_token_price_usd, 0),
      reserveUsd: safeNum(attr.reserve_in_usd, 0),
      fdvUsd: safeNum(attr.fdv_usd, 0),
      marketCapUsd: safeNum(attr.market_cap_usd, 0),
      volume24hUsd: safeNum(vol.h24, 0),
      volume6hUsd: safeNum(vol.h6, 0),
      volume1hUsd: safeNum(vol.h1, 0),
      chg1hPct: safeNum(chg.h1, 0),
      chg6hPct: safeNum(chg.h6, 0),
      chg24hPct: safeNum(chg.h24, 0),
      buys24h: safeNum(txH24.buys, 0),
      sells24h: safeNum(txH24.sells, 0),
      buyers24h: safeNum(txH24.buyers, 0),
      sellers24h: safeNum(txH24.sellers, 0),
      createdAt: attr.pool_created_at || null,
    };
  });
}

/**
 * Fetches multi-cohort Solana DEX pools + Solana ecosystem market tokens from CoinGecko.
 */
export async function fetchAtlasDataset({ apiConfig = {}, forceRefresh = false } = {}) {
  const endpoints = resolveEndpoints(apiConfig);
  const cacheKey = `dataset_${endpoints.mode}`;

  if (!forceRefresh) {
    const cached = readSessionCache(cacheKey);
    if (cached) return { ...cached, fromSessionCache: true };
  }

  try {
    const poolUrls = [
      { tag: 'trending', url: `${endpoints.onchainBase}/networks/solana/trending_pools?include=base_token,dex&page=1` },
      { tag: 'new', url: `${endpoints.onchainBase}/networks/solana/new_pools?include=base_token,dex&page=1` },
      { tag: 'raydium', url: `${endpoints.onchainBase}/networks/solana/dexes/raydium/pools?include=base_token,dex&page=1` },
      { tag: 'orca', url: `${endpoints.onchainBase}/networks/solana/dexes/orca/pools?include=base_token,dex&page=1` },
      { tag: 'top', url: `${endpoints.onchainBase}/networks/solana/pools?include=base_token,dex&page=1` },
    ];

    const marketsUrl =
      `${endpoints.cgBase}/coins/markets?vs_currency=usd&category=solana-ecosystem` +
      `&order=market_cap_desc&per_page=140&page=1&sparkline=false&price_change_percentage=1h,24h,7d`;

    const [batchA, marketsResult] = await Promise.all([
      Promise.allSettled(poolUrls.slice(0, 3).map((u) => fetchJson(u.url, endpoints.onchainHeaders))),
      fetchJson(marketsUrl, endpoints.cgHeaders).catch(() => null),
    ]);
    await new Promise((r) => setTimeout(r, 320));
    const batchB = await Promise.allSettled(
      poolUrls.slice(3).map((u) => fetchJson(u.url, endpoints.onchainHeaders))
    );
    const poolResults = [...batchA, ...batchB];

    const pools = [];
    poolResults.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value) {
        pools.push(...normalizePoolPayload(res.value, poolUrls[idx].tag));
      }
    });

    const coins =
      Array.isArray(marketsResult) && marketsResult.length > 0
        ? marketsResult
        : FALLBACK_SNAPSHOT.coins;

    if (pools.length === 0) {
      throw new Error('All pool endpoints rate-limited or unreachable');
    }

    const dataset = {
      pools,
      coins,
      sourceMode: 'live',
      providerLabel: endpoints.mode,
      fetchedAt: new Date().toISOString(),
    };

    writeSessionCache(cacheKey, dataset);
    return dataset;
  } catch (err) {
    return {
      pools: FALLBACK_SNAPSHOT.pools,
      coins: FALLBACK_SNAPSHOT.coins,
      sourceMode: 'snapshot-fallback',
      providerLabel: `${endpoints.mode} (Rate-Limit Snapshot Fallback)`,
      fetchedAt: FALLBACK_SNAPSHOT.fetchedAt,
      warning: err?.message || 'Using verified fallback snapshot',
    };
  }
}

/**
 * Fetches a single Solana pool by address (used when `?embed=1&pool=<address>` targets an arbitrary pool).
 */
export async function fetchSinglePool(poolAddress, apiConfig = {}) {
  if (!poolAddress) return null;
  const cacheKey = `pool_${poolAddress}`;
  const cached = readSessionCache(cacheKey);
  if (cached) return cached;

  const endpoints = resolveEndpoints(apiConfig);
  const cachedDataset = readSessionCache(`dataset_${endpoints.mode}`);
  const fromDataset = cachedDataset?.pools?.find((p) => p.address === poolAddress);
  if (fromDataset) return fromDataset;

  const url = `${endpoints.onchainBase}/networks/solana/pools/${encodeURIComponent(poolAddress)}?include=base_token,dex`;
  try {
    const json = await fetchJson(url, endpoints.onchainHeaders);
    const list = normalizePoolPayload(json, 'direct');
    const pool = list[0] || null;
    if (pool) writeSessionCache(cacheKey, pool);
    return pool;
  } catch {
    return FALLBACK_SNAPSHOT.pools.find((p) => p.address === poolAddress) || null;
  }
}

/**
 * Fetches 24-hour hourly OHLCV candles `[timestampSec, open, high, low, close, volumeUsd]` for a Solana pool.
 */
export async function fetchPoolOhlcv(poolAddress, apiConfig = {}, limit = 24) {
  if (!poolAddress) return [];
  const cacheKey = `ohlcv_${poolAddress}_${limit}`;
  const cached = readSessionCache(cacheKey);
  if (cached) return cached;

  const endpoints = resolveEndpoints(apiConfig);
  const url = `${endpoints.onchainBase}/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/hour?limit=${limit}`;
  try {
    const json = await fetchJson(url, endpoints.onchainHeaders);
    const rawList = json?.data?.attributes?.ohlcv_list || [];
    const candles = [...rawList]
      .map((row) => ({
        ts: safeNum(row[0], 0) * 1000,
        open: safeNum(row[1], 0),
        high: safeNum(row[2], 0),
        low: safeNum(row[3], 0),
        close: safeNum(row[4], 0),
        volumeUsd: safeNum(row[5], 0),
      }))
      .sort((a, b) => a.ts - b.ts);
    if (candles.length) writeSessionCache(cacheKey, candles);
    return candles;
  } catch {
    return FALLBACK_SNAPSHOT.ohlcvByPool?.[poolAddress] || FALLBACK_SNAPSHOT.defaultOhlcv || [];
  }
}
