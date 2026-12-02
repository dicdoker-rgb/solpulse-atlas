/**
 * ATLAS Empirical Analytics Engine (Pure Functions)
 * Turns live CoinGecko Market + Onchain DEX Pool + Solana RPC payloads into
 * reproducible liquidity fragility, venue efficiency, and narrative rotation insights.
 */

export const COHORT_ORDER = ['<24h', '1-7d', '7-30d', '>30d'];

export const COHORT_META = {
  '<24h': { label: 'Newly Minted (<24h)', shortLabel: '<24h', color: '#9E2A2B' },
  '1-7d': { label: 'Early Discovery (1–7d)', shortLabel: '1–7d', color: '#B45309' },
  '7-30d': { label: 'Seasoning (7–30d)', shortLabel: '7–30d', color: '#1D4ED8' },
  '>30d': { label: 'Mature Liquidity (>30d)', shortLabel: '>30d', color: '#0F6B58' },
};

export const SECTOR_ORDER = [
  'DEX & Perps',
  'LST & Staking',
  'AI & DePIN',
  'Memecoins',
  'Infra & Oracles',
  'Payments & RWA',
];

export const SECTOR_COLORS = {
  'DEX & Perps': '#0F6B58',
  'LST & Staking': '#1D4ED8',
  'AI & DePIN': '#7C3AED',
  'Memecoins': '#9E2A2B',
  'Infra & Oracles': '#B45309',
  'Payments & RWA': '#0E7490',
};

export const QUADRANT_META = {
  Leading: {
    label: 'Leading',
    subtitle: '+7d Rel. Momentum · +Volume Acceleration',
    color: '#0F6B58',
    bg: 'rgba(15, 107, 88, 0.08)',
  },
  Improving: {
    label: 'Improving',
    subtitle: '−7d Rel. Momentum · +Volume Acceleration',
    color: '#1D4ED8',
    bg: 'rgba(29, 78, 216, 0.08)',
  },
  Weakening: {
    label: 'Weakening',
    subtitle: '+7d Rel. Momentum · −Volume Acceleration',
    color: '#B45309',
    bg: 'rgba(180, 83, 9, 0.08)',
  },
  Lagging: {
    label: 'Lagging',
    subtitle: '−7d Rel. Momentum · −Volume Acceleration',
    color: '#9E2A2B',
    bg: 'rgba(158, 42, 43, 0.08)',
  },
};

const PEGGED_STABLE_IDS = new Set([
  'tether',
  'usd-coin',
  'usds',
  'ethena-usde',
  'ethena-staked-usde',
  'global-dollar',
  'usd1-wlfi',
  'paypal-usd',
  'open-usd',
  'usdgo',
  'syrupusdc',
  'euro-coin',
  'payfi-strategy-token-usdc',
  'susdai',
  'sofiusd',
  're-protocol-reusd',
  'usdtb',
  'apxusd',
  'usx',
  'societe-generale-forge-eurcv',
  'agora-dollar',
  'apyusd',
  'wrapped-savings-rusd',
  'frax-usd',
  'usd-infra',
  'wrappedm-by-m0',
  'cash-4',
]);

const WRAPPED_BRIDGE_IDS = new Set([
  'wrapped-solana',
  'wrapped-bitcoin',
  'coinbase-wrapped-btc',
  'ignition-fbtc',
  'solv-btc',
  'lombard-staked-btc',
  'tbtc',
  'gate-wrapped-btc',
  'universal-btc',
  'wrapped-ethereum-sollet',
  'omnibridge-bridged-zcash-solana',
]);

export function safeNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function median(values) {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!clean.length) return 0;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 0 ? (clean[mid - 1] + clean[mid]) / 2 : clean[mid];
}

export function formatCompactUsd(value) {
  const n = safeNum(value, 0);
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  if (abs >= 1) return `${sign}$${abs.toFixed(2)}`;
  if (abs === 0) return '$0';
  return `${sign}$${abs.toPrecision(3)}`;
}

export function formatRatio(value) {
  if (!Number.isFinite(value) || value <= 0) return '—';
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k×`;
  if (value >= 100) return `${Math.round(value)}×`;
  if (value >= 10) return `${value.toFixed(1)}×`;
  return `${value.toFixed(2)}×`;
}

export function formatPct(value, signed = true) {
  const n = safeNum(value, 0);
  const prefix = signed && n > 0 ? '+' : '';
  return `${prefix}${n.toFixed(1)}%`;
}

export function normalizeDexVenue(dexId = '', dexName = '') {
  const raw = `${dexId} ${dexName}`.toLowerCase();
  if (raw.includes('raydium')) return 'Raydium';
  if (raw.includes('orca')) return 'Orca';
  if (raw.includes('meteora')) return 'Meteora';
  if (raw.includes('pump')) return 'PumpSwap';
  return 'Emerging / Other';
}

export function bucketPoolCohort(ageHours) {
  if (!Number.isFinite(ageHours) || ageHours < 24) return '<24h';
  if (ageHours < 24 * 7) return '1-7d';
  if (ageHours < 24 * 30) return '7-30d';
  return '>30d';
}

/**
 * Enriches a normalized pool record with empirical fragility & turnover metrics.
 */
export function computePoolFragility(pool, nowMs = Date.now()) {
  const createdMs = pool.createdAt ? Date.parse(pool.createdAt) : NaN;
  const ageHours = Number.isFinite(createdMs)
    ? Math.max(0.05, (nowMs - createdMs) / 3_600_000)
    : 24 * 45;
  const cohort = bucketPoolCohort(ageHours);

  const reserveUsd = Math.max(0, safeNum(pool.reserveUsd, 0));
  const fdvUsd = Math.max(0, safeNum(pool.fdvUsd || pool.marketCapUsd, 0));
  const volume24hUsd = Math.max(0, safeNum(pool.volume24hUsd, 0));
  const buys24h = Math.max(0, safeNum(pool.buys24h, 0));
  const sells24h = Math.max(0, safeNum(pool.sells24h, 0));
  const totalTx24h = buys24h + sells24h;

  const isDrained = reserveUsd < 1000 && volume24hUsd >= 25_000;
  const isSurvived25k = reserveUsd >= 25_000;

  // Paper-FDV Illusion Ratio: $ of headline FDV sitting atop $1 of real pool reserve
  const paperFdvRatio =
    reserveUsd >= 100 && fdvUsd > 0 ? fdvUsd / reserveUsd : isDrained && fdvUsd > 0 ? 9999 : null;

  const turnover24h = reserveUsd >= 100 ? volume24hUsd / reserveUsd : null;
  const buySharePct = totalTx24h > 0 ? (buys24h / totalTx24h) * 100 : 50;
  const orderFlowSkewPct = buySharePct - 50; // + means net buy tx dominance

  let fragilityGrade = 'Moderate';
  if (isDrained || reserveUsd < 1000) {
    fragilityGrade = 'Drained';
  } else if (paperFdvRatio !== null && paperFdvRatio >= 100) {
    fragilityGrade = 'Paper Illusion';
  } else if (paperFdvRatio !== null && paperFdvRatio >= 25) {
    fragilityGrade = 'Fragile';
  } else if (reserveUsd >= 100_000 && (paperFdvRatio === null || paperFdvRatio < 15)) {
    fragilityGrade = 'Resilient';
  }

  return {
    ...pool,
    dexGroup: normalizeDexVenue(pool.dexId, pool.dexName),
    ageHours,
    ageDays: ageHours / 24,
    cohort,
    reserveUsd,
    fdvUsd,
    volume24hUsd,
    buys24h,
    sells24h,
    totalTx24h,
    buySharePct,
    orderFlowSkewPct,
    paperFdvRatio,
    turnover24h,
    isDrained,
    isSurvived25k,
    fragilityGrade,
  };
}

/**
 * Aggregates pool metrics across age cohorts (<24h, 1-7d, 7-30d, >30d).
 */
export function summarizeCohorts(enrichedPools) {
  return COHORT_ORDER.map((cohortKey) => {
    const items = enrichedPools.filter((p) => p.cohort === cohortKey);
    const ratios = items
      .filter((p) => p.paperFdvRatio !== null && p.paperFdvRatio < 9000)
      .map((p) => p.paperFdvRatio);
    const turnovers = items.filter((p) => p.turnover24h !== null).map((p) => p.turnover24h);
    const totalReserveUsd = items.reduce((s, p) => s + p.reserveUsd, 0);
    const totalVolume24hUsd = items.reduce((s, p) => s + p.volume24hUsd, 0);
    const totalFdvUsd = items.reduce((s, p) => s + p.fdvUsd, 0);
    const survivedCount = items.filter((p) => p.isSurvived25k).length;
    const drainedCount = items.filter((p) => p.isDrained || p.reserveUsd < 1000).length;

    return {
      cohort: cohortKey,
      label: COHORT_META[cohortKey].label,
      shortLabel: COHORT_META[cohortKey].shortLabel,
      color: COHORT_META[cohortKey].color,
      poolCount: items.length,
      totalReserveUsd,
      totalVolume24hUsd,
      totalFdvUsd,
      medianPaperFdvRatio: median(ratios),
      weightedPaperFdvRatio: totalReserveUsd > 0 ? totalFdvUsd / totalReserveUsd : 0,
      medianTurnover24h: median(turnovers),
      survivalRate25kPct: items.length > 0 ? (survivedCount / items.length) * 100 : 0,
      drainRatePct: items.length > 0 ? (drainedCount / items.length) * 100 : 0,
      survivedCount,
      drainedCount,
    };
  });
}

/**
 * Aggregates DEX venue market structure & liquidity efficiency across the live sample.
 */
export function summarizeDexVenues(enrichedPools) {
  const groups = ['Raydium', 'Orca', 'Meteora', 'PumpSwap', 'Emerging / Other'];
  const grandReserve = Math.max(1, enrichedPools.reduce((s, p) => s + p.reserveUsd, 0));
  const grandVolume = Math.max(1, enrichedPools.reduce((s, p) => s + p.volume24hUsd, 0));

  return groups
    .map((venue) => {
      const items = enrichedPools.filter((p) => p.dexGroup === venue);
      const reserveUsd = items.reduce((s, p) => s + p.reserveUsd, 0);
      const volume24hUsd = items.reduce((s, p) => s + p.volume24hUsd, 0);
      const buys = items.reduce((s, p) => s + p.buys24h, 0);
      const sells = items.reduce((s, p) => s + p.sells24h, 0);
      const txTotal = buys + sells;
      const ratios = items
        .filter((p) => p.paperFdvRatio !== null && p.paperFdvRatio < 9000)
        .map((p) => p.paperFdvRatio);
      const survived = items.filter((p) => p.isSurvived25k).length;

      return {
        venue,
        poolCount: items.length,
        reserveUsd,
        volume24hUsd,
        reserveSharePct: (reserveUsd / grandReserve) * 100,
        volumeSharePct: (volume24hUsd / grandVolume) * 100,
        aggregateTurnover: reserveUsd > 0 ? volume24hUsd / reserveUsd : 0,
        buySharePct: txTotal > 0 ? (buys / txTotal) * 100 : 50,
        medianPaperFdvRatio: median(ratios),
        survivalRate25kPct: items.length > 0 ? (survived / items.length) * 100 : 0,
      };
    })
    .filter((v) => v.poolCount > 0)
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd);
}

/**
 * Builds the full Solana Liquidity Survival & Fragility Study object and dynamic 3-paragraph editorial.
 */
export function buildLiquidityStudy(rawPools, nowMs = Date.now()) {
  // Deduplicate by pool address, preferring entries with fuller metadata
  const byAddr = new Map();
  for (const p of rawPools) {
    if (!p?.address) continue;
    const prev = byAddr.get(p.address);
    if (!prev || safeNum(p.reserveUsd) > safeNum(prev.reserveUsd)) {
      byAddr.set(p.address, p);
    }
  }

  const pools = Array.from(byAddr.values()).map((p) => computePoolFragility(p, nowMs));
  const cohorts = summarizeCohorts(pools);
  const venues = summarizeDexVenues(pools);

  const totalReserveUsd = pools.reduce((s, p) => s + p.reserveUsd, 0);
  const totalVolume24hUsd = pools.reduce((s, p) => s + p.volume24hUsd, 0);
  const validRatios = pools
    .filter((p) => p.paperFdvRatio !== null && p.paperFdvRatio < 9000)
    .map((p) => p.paperFdvRatio);

  const overallMedianPaperFdv = median(validRatios);
  const survived25kCount = pools.filter((p) => p.isSurvived25k).length;
  const overallSurvivalPct = pools.length ? (survived25kCount / pools.length) * 100 : 0;
  const drainedPools = pools.filter((p) => p.isDrained || p.reserveUsd < 1000);
  const illusionPools = pools
    .filter(
      (p) =>
        p.paperFdvRatio !== null &&
        p.paperFdvRatio < 9000 &&
        p.reserveUsd >= 5000 &&
        !/^(sol|wsol|wbtc|cbbtc|usdc|usdt)$/i.test(p.baseSymbol || '')
    )
    .sort((a, b) => b.paperFdvRatio - a.paperFdvRatio);

  const study = {
    sampledPoolCount: pools.length,
    totalReserveUsd,
    totalVolume24hUsd,
    overallTurnover: totalReserveUsd > 0 ? totalVolume24hUsd / totalReserveUsd : 0,
    overallMedianPaperFdv,
    survived25kCount,
    overallSurvivalPct,
    drainedCount: drainedPools.length,
    drainedVolume24hUsd: drainedPools.reduce((s, p) => s + p.volume24hUsd, 0),
    mostFragilePool: illusionPools[0] || pools[0] || null,
    deepestPool: [...pools].sort((a, b) => b.reserveUsd - a.reserveUsd)[0] || null,
    cohorts,
    venues,
    pools,
  };

  study.editorialParagraphs = composeSurvivalEditorial(study);
  return study;
}

/**
 * Dynamically writes a 3-paragraph analytical lead with zero hardcoded figures.
 */
export function composeSurvivalEditorial(study) {
  const newCohort = study.cohorts.find((c) => c.cohort === '<24h') || study.cohorts[0];
  const matureCohort = study.cohorts.find((c) => c.cohort === '>30d') || study.cohorts[study.cohorts.length - 1];
  const topVolVenue = study.venues[0];
  const topDepthVenue = [...study.venues].sort((a, b) => b.reserveUsd - a.reserveUsd)[0];
  const fragile = study.mostFragilePool;

  const p1 =
    `Across ${study.sampledPoolCount} active Solana liquidity pools tracked live via CoinGecko Onchain, ` +
    `${formatCompactUsd(study.totalVolume24hUsd)} in 24-hour trading volume clears against ` +
    `${formatCompactUsd(study.totalReserveUsd)} in real pool reserves — an aggregate capital velocity of ` +
    `${formatRatio(study.overallTurnover)}. Yet headline valuations mask stark exit fragility: the sample-wide median ` +
    `Paper-FDV Illusion Ratio stands at ${formatRatio(study.overallMedianPaperFdv)}, meaning every $1.00 of exitable ` +
    `AMM reserve supports ${formatCompactUsd(study.overallMedianPaperFdv)} of implied fully diluted value.`;

  const p2 =
    `Splitting the market by pool longevity exposes a sharp survival cliff. Among newly minted (<24h) pools ` +
    `(n=${newCohort?.poolCount ?? 0}), only ${formatPct(newCohort?.survivalRate25kPct ?? 0, false)} retain at least ` +
    `$25,000 in depth while ${formatPct(newCohort?.drainRatePct ?? 0, false)} already sit below $1,000 in residual liquidity` +
    (study.drainedVolume24hUsd > 0
      ? ` despite logging ${formatCompactUsd(study.drainedVolume24hUsd)} in prior 24-hour turnover.`
      : `.`) +
    ` By contrast, seasoned (>30d) pools (n=${matureCohort?.poolCount ?? 0}) post a ` +
    `${formatPct(matureCohort?.survivalRate25kPct ?? 0, false)} survival rate above $25,000 and hold ` +
    `${formatCompactUsd(matureCohort?.totalReserveUsd ?? 0)} in resting liquidity.`;

  const venueSentence =
    topVolVenue && topDepthVenue
      ? topVolVenue.venue === topDepthVenue.venue
        ? `${topVolVenue.venue} anchors both flow and depth, capturing ${formatPct(topVolVenue.volumeSharePct, false)} of 24h volume and ${formatPct(topDepthVenue.reserveSharePct, false)} of resting reserves (${formatRatio(topVolVenue.aggregateTurnover)} daily turnover).`
        : `Execution flow and resting depth bifurcate across venues: ${topVolVenue.venue} captures ${formatPct(topVolVenue.volumeSharePct, false)} of 24h volume (${formatRatio(topVolVenue.aggregateTurnover)} turnover), whereas ${topDepthVenue.venue} custodians ${formatPct(topDepthVenue.reserveSharePct, false)} of total reserve depth (${formatCompactUsd(topDepthVenue.reserveUsd)}).`
      : '';

  const fragileSentence = fragile
    ? ` At the extreme tail of valuation leverage, ${fragile.name} (${fragile.dexGroup}) carries ${formatCompactUsd(fragile.fdvUsd)} in headline FDV over ${formatCompactUsd(fragile.reserveUsd)} of pool reserve (${formatRatio(fragile.paperFdvRatio)} paper multiple).`
    : '';

  const p3 = `${venueSentence}${fragileSentence}`.trim();

  return [p1, p2, p3];
}

/**
 * Deterministically classifies Solana ecosystem tokens into 6 analytical sectors,
 * filtering pegged $1 stablecoins and passive cross-chain wrapped BTC/ETH bridges.
 */
export function classifySolanaSector(coin) {
  const id = String(coin?.id || '').toLowerCase();
  const sym = String(coin?.symbol || '').toLowerCase();
  const name = String(coin?.name || '').toLowerCase();

  if (PEGGED_STABLE_IDS.has(id) || /^(usdt|usdc|usds|usde|pyusd|fdusd|eurc|dai|frax)$/.test(sym)) {
    return null;
  }
  if (WRAPPED_BRIDGE_IDS.has(id)) {
    return null;
  }

  // LST & Staking
  if (
    id.includes('staked-sol') ||
    /^(jitosol|msol|bnsol|jupsol|dsol|vsol|psol|bbsol|jsol|dfdvsol|inf|jto|marinade|blaze)$/.test(sym) ||
    name.includes('staked sol') ||
    id === 'jito-governance-token'
  ) {
    return 'LST & Staking';
  }

  // DEX & Perps (DeFi execution, AMMs, lending/liquidity vaults)
  if (
    /^(jup|ray|orca|met|kmno|jlp|drift|pump|cake|fluid|aave|ena|borg|saros|step)$/.test(sym) ||
    /jupiter|raydium|orca|meteora|kamino|drift|perpetual|pancakeswap|pump-fun/.test(id)
  ) {
    return 'DEX & Perps';
  }

  // AI & DePIN
  if (
    /^(render|rndr|grass|hnt|iot|mobile|geod|ath|virtual|io|nos|2z|skr|akt|tao|fet|arc|griffain|ai16z)$/.test(sym) ||
    /render|grass|geodnet|aethir|virtual-protocol|doublezero|seeker|helium|hivemapper|ionet/.test(id)
  ) {
    return 'AI & DePIN';
  }

  // Payments & RWA (tokenized Treasuries, xStocks equities, gold, payment rails)
  if (
    id.includes('xstock') ||
    /^(usdy|usyc|buidl|ustb|jaaa|ousg|onyc|wylds|nopal|acred|zbcn|paxg|xaut0|wlfi|prime|auto|oza)$/.test(sym) ||
    /ondo|blackrock|superstate|securitize|zebec|xstock|treasury|gold/.test(id + ' ' + name)
  ) {
    return 'Payments & RWA';
  }

  // Memecoins & Culture
  if (
    /^(bonk|wif|pengu|trump|spx|fartcoin|popcat|mew|bome|pnut|goat|moodeng|npc|useless|yzy|giga|ponke|myro|slerf|chillguy)$/.test(sym) ||
    /dogwif|pudgy|bonk|spx6900|trump|fartcoin|memecoin|pepe|shib|doge/.test(id + ' ' + name)
  ) {
    return 'Memecoins';
  }

  // Infra & Oracles (SOL L1, Pyth, Bridges, L2/SVM, Gaming/Identity infra)
  return 'Infra & Oracles';
}

/**
 * Computes 4-Quadrant Relative Rotation Graph (RRG) coordinates and sector summaries
 * from CoinGecko `/coins/markets?category=solana-ecosystem`.
 */
export function computeNarrativeRotation(rawCoins) {
  const peggedStables = rawCoins.filter((c) => PEGGED_STABLE_IDS.has(String(c?.id || '').toLowerCase()));
  const stablecoinMcapUsd = peggedStables.reduce((s, c) => s + safeNum(c.market_cap, 0), 0);

  const solCoin = rawCoins.find((c) => c.id === 'solana' || String(c.symbol).toLowerCase() === 'sol');
  const sol7dPct = safeNum(
    solCoin?.price_change_percentage_7d_in_currency ?? solCoin?.price_change_percentage_7d,
    0
  );
  const solPriceUsd = safeNum(solCoin?.current_price, 0);

  const classified = [];
  for (const c of rawCoins) {
    const sector = classifySolanaSector(c);
    if (!sector) continue;
    const mcap = safeNum(c.market_cap, 0);
    const vol24h = safeNum(c.total_volume, 0);
    if (mcap <= 0) continue;

    const chg1h = safeNum(c.price_change_percentage_1h_in_currency, 0);
    const chg24h = safeNum(
      c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h,
      0
    );
    const chg7d = safeNum(
      c.price_change_percentage_7d_in_currency ?? c.price_change_percentage_7d,
      chg24h
    );

    const volToMcapPct = (vol24h / mcap) * 100;
    classified.push({
      id: c.id,
      symbol: String(c.symbol || '').toUpperCase(),
      name: c.name,
      image: c.image || '',
      sector,
      sectorColor: SECTOR_COLORS[sector] || '#5A524B',
      priceUsd: safeNum(c.current_price, 0),
      marketCapUsd: mcap,
      volume24hUsd: vol24h,
      chg1hPct: chg1h,
      chg24hPct: chg24h,
      chg7dPct: chg7d,
      volToMcapPct,
    });
  }

  // Benchmark: SOL 7d return (fallback to median if SOL missing) and ecosystem median turnover + 24h vs 7d pace
  const medianTurnoverPct = Math.max(0.25, median(classified.map((t) => t.volToMcapPct)));
  const benchmark7d = solCoin ? sol7dPct : median(classified.map((t) => t.chg7dPct));

  const tokens = classified.map((t) => {
    // X-axis: 7d Relative Momentum vs SOL (clamped to [-45, +45] for clean scatter readability while preserving raw)
    const relMomentum7d = t.chg7dPct - benchmark7d;

    // Y-axis: 24h Volume & Short-Term Impulse Acceleration
    // Combines log2 relative volume turnover vs ecosystem median + short-term 24h impulse vs 7d daily average
    const turnoverPulse = Math.log2(Math.max(0.05, t.volToMcapPct) / medianTurnoverPct) * 6;
    const impulseDelta = t.chg24hPct - t.chg7dPct / 7;
    const volAcceleration = turnoverPulse + impulseDelta * 0.65;

    let quadrant = 'Lagging';
    if (relMomentum7d >= 0 && volAcceleration >= 0) quadrant = 'Leading';
    else if (relMomentum7d < 0 && volAcceleration >= 0) quadrant = 'Improving';
    else if (relMomentum7d >= 0 && volAcceleration < 0) quadrant = 'Weakening';

    return {
      ...t,
      relMomentum7d,
      volAcceleration,
      plotX: Math.max(-42, Math.min(42, relMomentum7d)),
      plotY: Math.max(-28, Math.min(28, volAcceleration)),
      quadrant,
    };
  });

  const sectors = SECTOR_ORDER.map((sector) => {
    const items = tokens.filter((t) => t.sector === sector);
    const totalMcap = items.reduce((s, t) => s + t.marketCapUsd, 0);
    const totalVol = items.reduce((s, t) => s + t.volume24hUsd, 0);
    const avgRelMom = median(items.map((t) => t.relMomentum7d));
    const avgAccel = median(items.map((t) => t.volAcceleration));

    let quadrant = 'Lagging';
    if (avgRelMom >= 0 && avgAccel >= 0) quadrant = 'Leading';
    else if (avgRelMom < 0 && avgAccel >= 0) quadrant = 'Improving';
    else if (avgRelMom >= 0 && avgAccel < 0) quadrant = 'Weakening';

    const topMover = [...items].sort((a, b) => b.relMomentum7d - a.relMomentum7d)[0] || null;

    return {
      sector,
      color: SECTOR_COLORS[sector],
      tokenCount: items.length,
      totalMarketCapUsd: totalMcap,
      totalVolume24hUsd: totalVol,
      avgRelMomentum7d: avgRelMom,
      avgVolAcceleration: avgAccel,
      quadrant,
      topMover,
    };
  }).filter((s) => s.tokenCount > 0);

  const quadrantCounts = {
    Leading: tokens.filter((t) => t.quadrant === 'Leading').length,
    Improving: tokens.filter((t) => t.quadrant === 'Improving').length,
    Weakening: tokens.filter((t) => t.quadrant === 'Weakening').length,
    Lagging: tokens.filter((t) => t.quadrant === 'Lagging').length,
  };

  const leadSector = [...sectors].sort(
    (a, b) => b.avgRelMomentum7d + b.avgVolAcceleration - (a.avgRelMomentum7d + a.avgVolAcceleration)
  )[0];
  const laggingSector = [...sectors].sort(
    (a, b) => a.avgRelMomentum7d + a.avgVolAcceleration - (b.avgRelMomentum7d + b.avgVolAcceleration)
  )[0];

  const rotationSummary =
    `Relative to SOL (${formatPct(benchmark7d)} over 7d at ${formatCompactUsd(solPriceUsd)}), ` +
    `${quadrantCounts.Leading} of ${tokens.length} tracked Solana ecosystem assets sit in the Leading quadrant ` +
    `(+7d alpha & +24h volume acceleration) and ${quadrantCounts.Improving} in Improving. ` +
    (leadSector
      ? `${leadSector.sector} leads sector breadth (${leadSector.quadrant}, avg ${formatPct(leadSector.avgRelMomentum7d)} vs SOL` +
        (leadSector.topMover ? `, paced by ${leadSector.topMover.symbol}` : '') +
        `), `
      : '') +
    (laggingSector && laggingSector !== leadSector
      ? `while ${laggingSector.sector} trails in ${laggingSector.quadrant} (${formatPct(laggingSector.avgRelMomentum7d)} vs SOL). `
      : '') +
    `Separately, ${formatCompactUsd(stablecoinMcapUsd)} in pegged stablecoin float anchors ecosystem quote liquidity.`;

  return {
    solPriceUsd,
    benchmark7dPct: benchmark7d,
    medianTurnoverPct,
    stablecoinMcapUsd,
    tokens,
    sectors,
    quadrantCounts,
    rotationSummary,
  };
}

/**
 * Computes live Solana Mainnet throughput and epoch progress from JSON-RPC responses.
 */
export function computeSolanaThroughput(samples = [], epochInfo = null) {
  const validSamples = Array.isArray(samples)
    ? samples.filter((s) => safeNum(s?.samplePeriodSecs) > 0 && safeNum(s?.numTransactions) >= 0)
    : [];

  const totalSecs = validSamples.reduce((s, x) => s + safeNum(x.samplePeriodSecs, 60), 0);
  const totalTx = validSamples.reduce((s, x) => s + safeNum(x.numTransactions, 0), 0);
  const hasNonVoteField = validSamples.some((x) => typeof x.numNonVoteTransactions === 'number');
  const totalNonVoteTx = hasNonVoteField
    ? validSamples.reduce((s, x) => s + safeNum(x.numNonVoteTransactions, 0), 0)
    : 0;
  const totalSlots = validSamples.reduce((s, x) => s + safeNum(x.numSlots, 0), 0);

  const totalTps = totalSecs > 0 ? totalTx / totalSecs : 0;
  const nonVoteTps = hasNonVoteField && totalSecs > 0 ? totalNonVoteTx / totalSecs : totalTps;
  const preFilteredNonVote = hasNonVoteField && totalTx > 0 && totalTx === totalNonVoteTx;
  const voteTps = preFilteredNonVote ? 0 : Math.max(0, totalTps - nonVoteTps);
  const avgSlotTimeMs = totalSlots > 0 ? (totalSecs * 1000) / totalSlots : 400;

  const epoch = safeNum(epochInfo?.epoch, 0);
  const slotIndex = safeNum(epochInfo?.slotIndex, 0);
  const slotsInEpoch = Math.max(1, safeNum(epochInfo?.slotsInEpoch, 432_000));
  const absoluteSlot = safeNum(epochInfo?.absoluteSlot, validSamples[0]?.slot || 0);
  const epochProgressPct = epochInfo ? (slotIndex / slotsInEpoch) * 100 : 0;

  return {
    totalTps,
    nonVoteTps,
    voteTps,
    preFilteredNonVote,
    avgSlotTimeMs,
    epoch,
    absoluteSlot,
    epochProgressPct,
    sampleCount: validSamples.length,
  };
}

/**
 * Constructs live `?embed=1` URLs and responsive `<iframe>` HTML snippets.
 */
export function buildEmbedUrl(baseUrl, { view = 'pool', poolAddress = '', theme = 'paper' } = {}) {
  const cleanBase = String(baseUrl || 'https://dicdoker-rgb.github.io/solpulse-atlas/').split('?')[0];
  const params = new URLSearchParams();
  params.set('embed', '1');
  if (view === 'rotation') {
    params.set('view', 'rotation');
  } else if (view === 'fragility') {
    params.set('view', 'fragility');
  } else if (poolAddress) {
    params.set('pool', poolAddress);
  }
  if (theme && theme !== 'paper') {
    params.set('theme', theme);
  }
  return `${cleanBase}?${params.toString()}`;
}

export function buildEmbedSnippet(baseUrl, options = {}) {
  const src = buildEmbedUrl(baseUrl, options);
  const height = options.view === 'rotation' ? 460 : 420;
  return `<iframe src="${src}" width="100%" height="${height}" style="border:1px solid #d6c7b2;border-radius:6px;background:#fff6ec;" loading="lazy" title="ATLAS Solana Live Market Chart (Powered by CoinGecko)"></iframe>`;
}

/**
 * Generates an accurate, share-ready 5-post X (Twitter) research thread from live telemetry.
 */
export function generateXThread({ study, rotation, solanaStats, featuredPool, liveUrl }) {
  const newC = study.cohorts.find((c) => c.cohort === '<24h');
  const matC = study.cohorts.find((c) => c.cohort === '>30d');
  const topVenue = study.venues[0];
  const leadSec = [...rotation.sectors].sort((a, b) => b.avgRelMomentum7d - a.avgRelMomentum7d)[0];
  const shareUrl = liveUrl || 'https://dicdoker-rgb.github.io/solpulse-atlas/';

  const post1 =
    `1/5 SOLANA LIQUIDITY DISPATCH (Live Empirical Study)\n\n` +
    `We sampled ${study.sampledPoolCount} live Solana DEX pools via @coingecko Onchain.\n` +
    `• 24h Volume: ${formatCompactUsd(study.totalVolume24hUsd)}\n` +
    `• Real Pool Reserves: ${formatCompactUsd(study.totalReserveUsd)} (${formatRatio(study.overallTurnover)} turnover)\n` +
    `• Median Paper-FDV / Reserve Multiple: ${formatRatio(study.overallMedianPaperFdv)}`;

  const post2 =
    `2/5 THE SURVIVAL CLIFF (<24h vs >30d Pools)\n\n` +
    `Headline FDV rarely equals exitable liquidity:\n` +
    `• Newly Minted (<24h, n=${newC?.poolCount ?? 0}): ${formatPct(newC?.survivalRate25kPct ?? 0, false)} hold ≥$25K depth; ${formatPct(newC?.drainRatePct ?? 0, false)} sit <$1K.\n` +
    `• Mature (>30d, n=${matC?.poolCount ?? 0}): ${formatPct(matC?.survivalRate25kPct ?? 0, false)} hold ≥$25K depth (${formatCompactUsd(matC?.totalReserveUsd ?? 0)} reserve).`;

  const post3 =
    `3/5 VENUE EXECUTION & POOL SPOTLIGHT\n\n` +
    (topVenue
      ? `• ${topVenue.venue} leads sample flow with ${formatPct(topVenue.volumeSharePct, false)} volume share (${formatRatio(topVenue.aggregateTurnover)} daily turnover).\n`
      : '') +
    (featuredPool
      ? `• Spotlight ${featuredPool.name} (${featuredPool.dexGroup}): ${formatCompactUsd(featuredPool.volume24hUsd)} 24h vol vs ${formatCompactUsd(featuredPool.reserveUsd)} reserve (${formatRatio(featuredPool.paperFdvRatio)} FDV/Reserve).`
      : '');

  const post4 =
    `4/5 NARRATIVE ROTATION vs SOL (${formatPct(rotation.benchmark7dPct)} 7d)\n\n` +
    `Across ${rotation.tokens.length} Solana tokens:\n` +
    `• Leading: ${rotation.quadrantCounts.Leading} | Improving: ${rotation.quadrantCounts.Improving} | Weakening: ${rotation.quadrantCounts.Weakening} | Lagging: ${rotation.quadrantCounts.Lagging}\n` +
    (leadSec
      ? `• Top Sector: ${leadSec.sector} (${formatPct(leadSec.avgRelMomentum7d)} avg 7d vs SOL)`
      : '');

  const post5 =
    `5/5 ON-CHAIN PULSE & LIVE EMBED\n\n` +
    `Solana Mainnet Epoch ${solanaStats.epoch} (${solanaStats.nonVoteTps.toFixed(0)} non-vote tx/s, ${solanaStats.avgSlotTimeMs.toFixed(0)}ms slots).\n\n` +
    `Explore the interactive charts or embed live widgets in your own research:\n${shareUrl}\n\n` +
    `Data powered by CoinGecko (coingecko.com)`;

  return [post1, post2, post3, post4, post5];
}

/**
 * Generates a complete Markdown newsletter report (used by both the web studio and `cli/atlas-report.mjs`).
 */
export function generateMarkdownReport({
  study,
  rotation,
  solanaStats,
  featuredPool,
  generatedAt = new Date().toISOString(),
  liveUrl = 'https://dicdoker-rgb.github.io/solpulse-atlas/',
}) {
  const lines = [
    `# ATLAS — The Solana Market & Liquidity Review`,
    `*Generated live: ${generatedAt} · Solana Epoch ${solanaStats.epoch} (Slot ${solanaStats.absoluteSlot.toLocaleString('en-US')}, ${solanaStats.nonVoteTps.toFixed(0)} non-vote TPS)*`,
    ``,
    `> **Attribution:** Market & DEX pool data powered by [CoinGecko](https://www.coingecko.com) & CoinGecko Onchain (GeckoTerminal). Solana network telemetry via public Mainnet JSON-RPC.`,
    ``,
    `## I. Executive Lead — Liquidity Survival & Valuation Leverage`,
    ``,
    ...study.editorialParagraphs.map((p) => `${p}\n`),
    `### Cohort Survival & Paper-FDV Illusion Table`,
    ``,
    `| Pool Age Cohort | Pools | Real Reserve (USD) | 24h Volume (USD) | Median FDV / Reserve | Survival ≥$25K | Drained (<$1K) |`,
    `| :--- | ---: | ---: | ---: | ---: | ---: | ---: |`,
    ...study.cohorts.map(
      (c) =>
        `| ${c.label} | ${c.poolCount} | ${formatCompactUsd(c.totalReserveUsd)} | ${formatCompactUsd(c.totalVolume24hUsd)} | ${formatRatio(c.medianPaperFdvRatio)} | ${formatPct(c.survivalRate25kPct, false)} | ${formatPct(c.drainRatePct, false)} |`
    ),
    ``,
    `### DEX Venue Efficiency Matrix`,
    ``,
    `| DEX Venue | Pools | Reserve Share | 24h Volume Share | Vol / Reserve Turnover | 24h Buy Tx % | Survival ≥$25K |`,
    `| :--- | ---: | ---: | ---: | ---: | ---: | ---: |`,
    ...study.venues.map(
      (v) =>
        `| ${v.venue} | ${v.poolCount} | ${formatPct(v.reserveSharePct, false)} (${formatCompactUsd(v.reserveUsd)}) | ${formatPct(v.volumeSharePct, false)} (${formatCompactUsd(v.volume24hUsd)}) | ${formatRatio(v.aggregateTurnover)} | ${formatPct(v.buySharePct, false)} | ${formatPct(v.survivalRate25kPct, false)} |`
    ),
    ``,
    `## II. Solana Narrative Rotation Quadrant (vs SOL ${formatPct(rotation.benchmark7dPct)} 7d)`,
    ``,
    `${rotation.rotationSummary}`,
    ``,
    `| Sub-Sector | Tokens | Sector MCap | 24h Volume | Avg 7d vs SOL | Avg Vol Accel | Quadrant | Top Mover |`,
    `| :--- | ---: | ---: | ---: | ---: | ---: | :--- | :--- |`,
    ...rotation.sectors.map(
      (s) =>
        `| ${s.sector} | ${s.tokenCount} | ${formatCompactUsd(s.totalMarketCapUsd)} | ${formatCompactUsd(s.totalVolume24hUsd)} | ${formatPct(s.avgRelMomentum7d)} | ${s.avgVolAcceleration >= 0 ? '+' : ''}${s.avgVolAcceleration.toFixed(1)} | **${s.quadrant}** | ${s.topMover ? `${s.topMover.symbol} (${formatPct(s.topMover.relMomentum7d)})` : '—'} |`
    ),
    ``,
  ];

  if (featuredPool) {
    lines.push(
      `## III. Live Embeddable Spotlight — ${featuredPool.name} (${featuredPool.dexGroup})`,
      ``,
      `- **Pool Address:** \`${featuredPool.address}\``,
      `- **Real Reserve:** ${formatCompactUsd(featuredPool.reserveUsd)} · **24h Volume:** ${formatCompactUsd(featuredPool.volume24hUsd)} · **Paper-FDV Ratio:** ${formatRatio(featuredPool.paperFdvRatio)}`,
      `- **Live Newsletter Embed Snippet:**`,
      ``,
      '```html',
      buildEmbedSnippet(liveUrl, { view: 'pool', poolAddress: featuredPool.address }),
      '```',
      ``
    );
  }

  lines.push(
    `---`,
    `*Interactive Edition & Embed Studio: [${liveUrl}](${liveUrl}) · Data powered by [CoinGecko](https://www.coingecko.com)*`
  );

  return lines.join('\n');
}
