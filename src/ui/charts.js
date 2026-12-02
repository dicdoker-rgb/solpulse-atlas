import {
  formatCompactUsd,
  formatPct,
  formatRatio,
  QUADRANT_META,
  SECTOR_COLORS,
} from '../lib/insights.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatSpotPrice(p) {
  const n = Number(p || 0);
  if (!Number.isFinite(n) || n <= 0) return '$0.00';
  if (n >= 100) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (n >= 1) return `$${n.toFixed(3)}`;
  if (n >= 0.01) return `$${n.toFixed(5)}`;
  return `$${n.toExponential(2)}`;
}

/**
 * Chart 1A: Cohort Liquidity Survival (>= $25K) vs Drain (< $1K) & Paper-FDV Multiple
 */
export function renderCohortFragilitySvg(cohorts = []) {
  const width = 760;
  const height = 290;
  const maxRatio = Math.max(10, ...cohorts.map((c) => c.medianPaperFdvRatio || 0));

  const rows = cohorts
    .map((c, idx) => {
      const y = 66 + idx * 52;
      const survW = Math.max(2, (Math.min(100, c.survivalRate25kPct) / 100) * 210);
      const drainW = Math.max(2, (Math.min(100, c.drainRatePct) / 100) * 210);
      const ratioNorm =
        c.medianPaperFdvRatio > 0
          ? Math.log10(1 + c.medianPaperFdvRatio) / Math.log10(1 + maxRatio)
          : 0;
      const ratioW = Math.max(4, ratioNorm * 210);

      return `
        <g transform="translate(0, ${y})">
          <line x1="16" y1="36" x2="${width - 16}" y2="36" stroke="#E5D7C3" stroke-dasharray="2,3" />
          <text x="16" y="14" fill="#1B1917" font-family="'Plus Jakarta Sans', sans-serif" font-size="12.5" font-weight="700">${esc(c.label)}</text>
          <text x="16" y="29" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="10.5">n=${c.poolCount} · Res ${esc(formatCompactUsd(c.totalReserveUsd))}</text>

          <!-- Survival >= $25K bar -->
          <rect x="225" y="3" width="210" height="12" rx="2" fill="#EFE3D3" />
          <rect x="225" y="3" width="${survW.toFixed(1)}" height="12" rx="2" fill="#0F6B58" />
          <text x="442" y="13" fill="#0F6B58" font-family="'JetBrains Mono', monospace" font-size="11" font-weight="600">${c.survivalRate25kPct.toFixed(0)}% ≥$25K</text>

          <!-- Drained < $1K bar -->
          <rect x="225" y="19" width="210" height="9" rx="2" fill="#EFE3D3" />
          <rect x="225" y="19" width="${drainW.toFixed(1)}" height="9" rx="2" fill="#9E2A2B" opacity="0.82" />
          <text x="442" y="27" fill="#9E2A2B" font-family="'JetBrains Mono', monospace" font-size="10">${c.drainRatePct.toFixed(0)}% &lt;$1K</text>

          <!-- Paper FDV / Reserve multiple -->
          <rect x="525" y="8" width="155" height="16" rx="2" fill="#EFE3D3" />
          <rect x="525" y="8" width="${((ratioW / 210) * 155).toFixed(1)}" height="16" rx="2" fill="${c.color}" />
          <text x="688" y="20" fill="#1B1917" font-family="'JetBrains Mono', monospace" font-size="11.5" font-weight="700">${esc(formatRatio(c.medianPaperFdvRatio))}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="atlas-svg" role="img" aria-label="Solana Pool Cohort Survival and Paper-FDV Ratio">
      <rect width="${width}" height="${height}" fill="#FFFBF5" rx="4" />
      <line x1="16" y1="42" x2="${width - 16}" y2="42" stroke="#1B1917" stroke-width="1.2" />
      <text x="16" y="28" fill="#5A524B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.06em">POOL LONGEVITY COHORT</text>
      <text x="225" y="28" fill="#5A524B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.06em">SURVIVAL (≥$25K) VS DRAIN (&lt;$1K)</text>
      <text x="525" y="28" fill="#5A524B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.06em">MEDIAN FDV / RESERVE (LOG)</text>
      ${rows}
      <text x="16" y="${height - 8}" fill="#6E6359" font-family="'Plus Jakarta Sans', sans-serif" font-size="10.5">Source: CoinGecko Onchain live Solana sample · Paper-FDV multiple = Headline FDV ÷ Exitable Pool Reserve USD</text>
    </svg>
  `;
}

/**
 * Chart 1B: DEX Venue Volume Share vs Resting Reserve Share Butterfly Comparison
 */
export function renderVenueShareSvg(venues = []) {
  const width = 760;
  const rowH = 46;
  const height = 68 + Math.max(1, venues.length) * rowH + 22;

  const rows = venues
    .map((v, idx) => {
      const y = 58 + idx * rowH;
      const volW = Math.max(3, (Math.min(100, v.volumeSharePct) / 100) * 215);
      const resW = Math.max(3, (Math.min(100, v.reserveSharePct) / 100) * 215);

      return `
        <g transform="translate(0, ${y})">
          <line x1="16" y1="34" x2="${width - 16}" y2="34" stroke="#E5D7C3" stroke-dasharray="2,3" />
          <text x="16" y="15" fill="#1B1917" font-family="'Plus Jakarta Sans', sans-serif" font-size="12.5" font-weight="700">${esc(v.venue)}</text>
          <text x="16" y="29" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="10">n=${v.poolCount} · Buy ${v.buySharePct.toFixed(0)}%</text>

          <!-- Left wing: 24h Volume Share -->
          <text x="${(365 - volW - 8).toFixed(1)}" y="19" text-anchor="end" fill="#9E2A2B" font-family="'JetBrains Mono', monospace" font-size="11" font-weight="600">${v.volumeSharePct.toFixed(1)}%</text>
          <rect x="${(365 - volW).toFixed(1)}" y="7" width="${volW.toFixed(1)}" height="16" rx="2" fill="#9E2A2B" opacity="0.88" />

          <!-- Center spine -->
          <line x1="370" y1="2" x2="370" y2="30" stroke="#1B1917" stroke-width="1" />

          <!-- Right wing: Reserve Depth Share -->
          <rect x="375" y="7" width="${resW.toFixed(1)}" height="16" rx="2" fill="#0F6B58" opacity="0.88" />
          <text x="${(375 + resW + 8).toFixed(1)}" y="19" fill="#0F6B58" font-family="'JetBrains Mono', monospace" font-size="11" font-weight="600">${v.reserveSharePct.toFixed(1)}%</text>

          <!-- Turnover badge -->
          <text x="742" y="19" text-anchor="end" fill="#1B1917" font-family="'JetBrains Mono', monospace" font-size="11.5" font-weight="700">${esc(formatRatio(v.aggregateTurnover))}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="atlas-svg" role="img" aria-label="Solana DEX Venue Volume Share vs Reserve Share">
      <rect width="${width}" height="${height}" fill="#FFFBF5" rx="4" />
      <line x1="16" y1="42" x2="${width - 16}" y2="42" stroke="#1B1917" stroke-width="1.2" />
      <text x="16" y="28" fill="#5A524B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.06em">SOLANA VENUE</text>
      <text x="360" y="28" text-anchor="end" fill="#9E2A2B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.05em">← 24H VOLUME SHARE</text>
      <text x="380" y="28" fill="#0F6B58" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.05em">RESTING RESERVE SHARE →</text>
      <text x="742" y="28" text-anchor="end" fill="#5A524B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.05em">TURNOVER</text>
      ${rows}
      <text x="16" y="${height - 7}" fill="#6E6359" font-family="'Plus Jakarta Sans', sans-serif" font-size="10.5">Data powered by CoinGecko · Turnover = 24h Venue Volume ÷ Resting Venue Pool Reserve</text>
    </svg>
  `;
}

/**
 * Chart 1C & Embed Mode: 24-Hour Hourly OHLCV Price Curve + Volume Bars for Selected Solana Pool
 */
export function renderPoolOhlcvSvg(candles = [], pool = null) {
  const width = 680;
  const height = 210;
  const padL = 16;
  const padR = 76;
  const priceTop = 18;
  const priceBot = 138;
  const volTop = 148;
  const volBot = 186;
  const plotW = width - padL - padR;

  let activeCandles = candles;
  if ((!activeCandles || activeCandles.length < 2) && pool?.priceUsd > 0) {
    const now = Date.now();
    const p0 = pool.priceUsd;
    const p1h = p0 / Math.max(0.05, 1 + Number(pool.chg1hPct || 0) / 100);
    const p6h = p0 / Math.max(0.05, 1 + Number(pool.chg6hPct || 0) / 100);
    const p24h = p0 / Math.max(0.05, 1 + Number(pool.chg24hPct || 0) / 100);
    const vAvg = Math.max(100, Number(pool.volume24hUsd || 0) / 24);
    activeCandles = [
      { ts: now - 24 * 3600e3, open: p24h, high: Math.max(p24h, p6h), low: Math.min(p24h, p6h), close: p24h, volumeUsd: vAvg * 0.8 },
      { ts: now - 12 * 3600e3, open: p24h, high: Math.max(p24h, p6h), low: Math.min(p24h, p6h), close: (p24h + p6h) / 2, volumeUsd: vAvg * 0.9 },
      { ts: now - 6 * 3600e3, open: (p24h + p6h) / 2, high: Math.max(p6h, p1h), low: Math.min(p6h, p1h), close: p6h, volumeUsd: vAvg * 1.1 },
      { ts: now - 1 * 3600e3, open: p6h, high: Math.max(p6h, p1h), low: Math.min(p6h, p1h), close: p1h, volumeUsd: Number(pool.volume1hUsd || vAvg) },
      { ts: now, open: p1h, high: Math.max(p1h, p0), low: Math.min(p1h, p0), close: p0, volumeUsd: Number(pool.volume1hUsd || vAvg) },
    ];
  }

  if (!activeCandles || activeCandles.length < 2) {
    return `
      <svg viewBox="0 0 ${width} ${height}" class="atlas-svg">
        <rect width="${width}" height="${height}" fill="#FFFBF5" rx="4" />
        <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#6E6359" font-family="'Plus Jakarta Sans', sans-serif" font-size="13">
          Hourly OHLCV history still indexing for newly created pool (${esc(pool?.name || 'Solana Pool')})
        </text>
      </svg>
    `;
  }
  candles = activeCandles;

  const lows = candles.map((c) => c.low).filter((v) => v > 0);
  const highs = candles.map((c) => c.high).filter((v) => v > 0);
  const minP = Math.min(...lows);
  const maxP = Math.max(...highs);
  const spanP = Math.max(minP * 0.001, maxP - minP);
  const maxVol = Math.max(1, ...candles.map((c) => c.volumeUsd));

  const xAt = (i) => padL + (i / (candles.length - 1)) * plotW;
  const yAt = (p) => priceBot - ((p - minP) / spanP) * (priceBot - priceTop);

  const firstClose = candles[0].open || candles[0].close;
  const lastClose = candles[candles.length - 1].close;
  const isUp = lastClose >= firstClose;
  const strokeColor = isUp ? '#0F6B58' : '#9E2A2B';
  const fillId = isUp ? 'atlasGradUp' : 'atlasGradDown';

  const linePts = candles.map((c, i) => `${xAt(i).toFixed(1)},${yAt(c.close).toFixed(1)}`).join(' ');
  const areaPts = `${xAt(0).toFixed(1)},${priceBot} ${linePts} ${xAt(candles.length - 1).toFixed(1)},${priceBot}`;

  const barW = Math.max(4, (plotW / candles.length) * 0.62);
  const barsAndWicks = candles
    .map((c, i) => {
      const cx = xAt(i);
      const yHi = yAt(c.high);
      const yLo = yAt(c.low);
      const vH = Math.max(2, (c.volumeUsd / maxVol) * (volBot - volTop));
      const cUp = c.close >= c.open;
      return `
        <line x1="${cx.toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${cUp ? '#0F6B58' : '#9E2A2B'}" stroke-opacity="0.32" stroke-width="1.5" />
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${(volBot - vH).toFixed(1)}" width="${barW.toFixed(1)}" height="${vH.toFixed(1)}" fill="${cUp ? '#0F6B58' : '#9E2A2B'}" opacity="0.55" rx="1" />
      `;
    })
    .join('');

  const fmtTime = (ms) => {
    const d = new Date(ms);
    return `${String(d.getUTCHours()).padStart(2, '0')}:00 UTC`;
  };

  return `
    <svg viewBox="0 0 ${width} ${height}" class="atlas-svg" role="img" aria-label="24-hour Hourly OHLCV Chart">
      <defs>
        <linearGradient id="${fillId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.22" />
          <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="#FFFBF5" rx="4" />
      <!-- Horizontal reference rules -->
      <line x1="${padL}" y1="${priceTop}" x2="${padL + plotW}" y2="${priceTop}" stroke="#E5D7C3" stroke-dasharray="3,3" />
      <line x1="${padL}" y1="${((priceTop + priceBot) / 2).toFixed(1)}" x2="${padL + plotW}" y2="${((priceTop + priceBot) / 2).toFixed(1)}" stroke="#E5D7C3" stroke-dasharray="3,3" />
      <line x1="${padL}" y1="${priceBot}" x2="${padL + plotW}" y2="${priceBot}" stroke="#CBB9A1" />
      <line x1="${padL}" y1="${volBot}" x2="${padL + plotW}" y2="${volBot}" stroke="#1B1917" stroke-width="1" />

      <polygon points="${areaPts}" fill="url(#${fillId})" />
      ${barsAndWicks}
      <polyline points="${linePts}" fill="none" stroke="${strokeColor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
      <circle cx="${xAt(candles.length - 1).toFixed(1)}" cy="${yAt(lastClose).toFixed(1)}" r="4" fill="${strokeColor}" stroke="#FFFBF5" stroke-width="1.5" />

      <!-- Right price axis -->
      <text x="${width - 8}" y="${priceTop + 4}" text-anchor="end" fill="#5A524B" font-family="'JetBrains Mono', monospace" font-size="10">${esc(formatSpotPrice(maxP))}</text>
      <text x="${width - 8}" y="${((priceTop + priceBot) / 2 + 4).toFixed(1)}" text-anchor="end" fill="#5A524B" font-family="'JetBrains Mono', monospace" font-size="10">${esc(formatSpotPrice((maxP + minP) / 2))}</text>
      <text x="${width - 8}" y="${priceBot}" text-anchor="end" fill="#5A524B" font-family="'JetBrains Mono', monospace" font-size="10">${esc(formatSpotPrice(minP))}</text>
      <text x="${width - 8}" y="${volTop + 12}" text-anchor="end" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="9.5">Pk ${esc(formatCompactUsd(maxVol))}</text>

      <!-- Time labels -->
      <text x="${padL}" y="${height - 7}" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="10">${esc(fmtTime(candles[0].ts))}</text>
      <text x="${(padL + plotW / 2).toFixed(1)}" y="${height - 7}" text-anchor="middle" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="10">${esc(fmtTime(candles[Math.floor(candles.length / 2)].ts))}</text>
      <text x="${padL + plotW}" y="${height - 7}" text-anchor="end" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="10">${esc(fmtTime(candles[candles.length - 1].ts))}</text>
    </svg>
  `;
}

/**
 * Chart 2: Interactive 4-Quadrant Solana Narrative Relative Rotation Graph (RRG)
 */
export function renderRotationQuadrantSvg(tokens = [], selectedId = '', activeSector = 'ALL') {
  const width = 780;
  const height = 450;
  const padL = 56;
  const padR = 26;
  const padT = 32;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const midX = padL + plotW / 2;
  const midY = padT + plotH / 2;

  const visible =
    activeSector && activeSector !== 'ALL'
      ? tokens.filter((t) => t.sector === activeSector)
      : tokens;

  const xScale = (val) => midX + (Math.max(-42, Math.min(42, val)) / 42) * (plotW / 2 - 28);
  const yScale = (val) => midY - (Math.max(-28, Math.min(28, val)) / 28) * (plotH / 2 - 42);

  // Choose top tokens by market cap + extreme movers to label cleanly without overlap
  const sortedForLabels = [...visible].sort(
    (a, b) =>
      Math.log10(Math.max(1, b.marketCapUsd)) * 2 +
      Math.abs(b.relMomentum7d) * 0.15 -
      (Math.log10(Math.max(1, a.marketCapUsd)) * 2 + Math.abs(a.relMomentum7d) * 0.15)
  );
  const placedBoxes = [];

  const nodesSvg = sortedForLabels
    .map((t) => {
      const cx = xScale(t.plotX);
      const cy = yScale(t.plotY);
      const logM = Math.log10(Math.max(1e6, t.marketCapUsd));
      const r = Math.max(5.5, Math.min(16, (logM - 6) * 2.7 + 5.5));
      const isSelected = t.id === selectedId;
      const color = SECTOR_COLORS[t.sector] || '#1B1917';

      const lx = cx + r + 4;
      const ly = cy + 3.5;
      const box = { x1: lx - 2, y1: ly - 10, x2: lx + t.symbol.length * 6.8 + 4, y2: ly + 3 };
      const overlaps = placedBoxes.some(
        (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)
      );
      const showLabel = isSelected || (!overlaps && placedBoxes.length < 22 && lx + 36 < width - padR);
      if (showLabel) placedBoxes.push(box);

      return `
        <g class="rrg-node" data-token-id="${esc(t.id)}" style="cursor:pointer;">
          ${isSelected ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r + 5).toFixed(1)}" fill="none" stroke="#1B1917" stroke-width="2" stroke-dasharray="3,2" />` : ''}
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" fill-opacity="${isSelected ? '0.95' : '0.78'}" stroke="#FFFBF5" stroke-width="1.5">
            <title>${esc(t.name)} (${esc(t.symbol)}) · ${esc(t.sector)} · 7d vs SOL: ${esc(formatPct(t.relMomentum7d))} · 24h Vol: ${esc(formatCompactUsd(t.volume24hUsd))}</title>
          </circle>
          ${
            showLabel
              ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#1B1917" font-family="'JetBrains Mono', monospace" font-size="${isSelected ? '11.5' : '10'}" font-weight="${isSelected ? '700' : '600'}">${esc(t.symbol)}</text>`
              : ''
          }
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="atlas-svg rrg-svg" role="img" aria-label="Solana Narrative Relative Rotation Quadrant">
      <rect width="${width}" height="${height}" fill="#FFFBF5" rx="4" />

      <!-- 4 Quadrant Washes -->
      <rect x="${midX}" y="${padT}" width="${plotW / 2}" height="${plotH / 2}" fill="${QUADRANT_META.Leading.bg}" />
      <rect x="${padL}" y="${padT}" width="${plotW / 2}" height="${plotH / 2}" fill="${QUADRANT_META.Improving.bg}" />
      <rect x="${midX}" y="${midY}" width="${plotW / 2}" height="${plotH / 2}" fill="${QUADRANT_META.Weakening.bg}" />
      <rect x="${padL}" y="${midY}" width="${plotW / 2}" height="${plotH / 2}" fill="${QUADRANT_META.Lagging.bg}" />

      <!-- Quadrant Corner Labels -->
      <text x="${width - padR - 10}" y="${padT + 20}" text-anchor="end" fill="#0F6B58" font-family="'Newsreader', Georgia, serif" font-size="14" font-weight="700">LEADING ↗</text>
      <text x="${width - padR - 10}" y="${padT + 34}" text-anchor="end" fill="#0F6B58" font-family="'Plus Jakarta Sans', sans-serif" font-size="9.5">+Rel. Momentum · +Vol Pulse</text>

      <text x="${padL + 10}" y="${padT + 20}" fill="#1D4ED8" font-family="'Newsreader', Georgia, serif" font-size="14" font-weight="700">↖ IMPROVING</text>
      <text x="${padL + 10}" y="${padT + 34}" fill="#1D4ED8" font-family="'Plus Jakarta Sans', sans-serif" font-size="9.5">−Rel. Momentum · +Vol Pulse</text>

      <text x="${width - padR - 10}" y="${padT + plotH - 22}" text-anchor="end" fill="#B45309" font-family="'Newsreader', Georgia, serif" font-size="14" font-weight="700">WEAKENING ↘</text>
      <text x="${width - padR - 10}" y="${padT + plotH - 8}" text-anchor="end" fill="#B45309" font-family="'Plus Jakarta Sans', sans-serif" font-size="9.5">+Rel. Momentum · −Vol Pulse</text>

      <text x="${padL + 10}" y="${padT + plotH - 22}" fill="#9E2A2B" font-family="'Newsreader', Georgia, serif" font-size="14" font-weight="700">↙ LAGGING</text>
      <text x="${padL + 10}" y="${padT + plotH - 8}" fill="#9E2A2B" font-family="'Plus Jakarta Sans', sans-serif" font-size="9.5">−Rel. Momentum · −Vol Pulse</text>

      <!-- Outer Frame & Origin Crosshair -->
      <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#CBB9A1" stroke-width="1.1" />
      <line x1="${midX}" y1="${padT}" x2="${midX}" y2="${padT + plotH}" stroke="#1B1917" stroke-width="1.2" stroke-dasharray="4,4" />
      <line x1="${padL}" y1="${midY}" x2="${padL + plotW}" y2="${midY}" stroke="#1B1917" stroke-width="1.2" stroke-dasharray="4,4" />

      <!-- Axis Ticks & Titles -->
      <text x="${midX}" y="${padT + plotH + 18}" text-anchor="middle" fill="#1B1917" font-family="'JetBrains Mono', monospace" font-size="10" font-weight="600">0.0% (SOL Benchmark)</text>
      <text x="${padL}" y="${padT + plotH + 18}" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="10">−40% vs SOL</text>
      <text x="${padL + plotW}" y="${padT + plotH + 18}" text-anchor="end" fill="#6E6359" font-family="'JetBrains Mono', monospace" font-size="10">+40% vs SOL</text>
      <text x="${midX}" y="${height - 8}" text-anchor="middle" fill="#5A524B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.05em">7-DAY RELATIVE PRICE MOMENTUM VS SOL BENCHMARK →</text>

      <text x="16" y="${midY}" text-anchor="middle" transform="rotate(-90 16 ${midY})" fill="#5A524B" font-family="'Plus Jakarta Sans', sans-serif" font-size="11" font-weight="700" letter-spacing="0.05em">24H VOLUME &amp; IMPULSE ACCELERATION →</text>

      ${nodesSvg}
    </svg>
  `;
}

/**
 * High-DPI HTML5 Canvas Research Card Renderer (1200x675) with CoinGecko Attribution Watermark
 */
export function drawResearchCardCanvas(
  canvas,
  { view = 'pool', pool, candles = [], study, rotation, solanaStats }
) {
  if (!canvas) return;
  const W = 1200;
  const H = 675;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // FT Broadsheet Warm Paper Background
  ctx.fillStyle = '#FFF6EC';
  ctx.fillRect(0, 0, W, H);

  // Top Editorial Crimson Rule + Double Ink Rule
  ctx.fillStyle = '#9E2A2B';
  ctx.fillRect(48, 34, W - 96, 5);
  ctx.fillStyle = '#1B1917';
  ctx.fillRect(48, 44, W - 96, 1.5);

  // Masthead Kicker
  ctx.fillStyle = '#9E2A2B';
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ATLAS · THE SOLANA MARKET & LIQUIDITY REVIEW', 48, 74);

  ctx.fillStyle = '#5A524B';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  const stamp = `SOLANA EPOCH ${solanaStats?.epoch || '—'} · ${Math.round(solanaStats?.nonVoteTps || 0)} NON-VOTE TPS · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  ctx.textAlign = 'right';
  ctx.fillText(stamp, W - 48, 74);
  ctx.textAlign = 'left';

  if (view === 'rotation' && rotation) {
    ctx.fillStyle = '#1B1917';
    ctx.font = '700 36px Georgia, serif';
    ctx.fillText('Solana Narrative Relative Rotation Quadrant', 48, 122);

    ctx.fillStyle = '#5A524B';
    ctx.font = '400 18px Georgia, serif';
    ctx.fillText(
      `7-Day Relative Alpha vs SOL (${formatPct(rotation.benchmark7dPct)}) × 24h Volume Acceleration (${rotation.tokens.length} Ecosystem Assets)`,
      48,
      154
    );

    // 4 Quadrant Mini Cards
    const qKeys = ['Leading', 'Improving', 'Weakening', 'Lagging'];
    qKeys.forEach((qk, i) => {
      const bx = 48 + i * 282;
      const by = 176;
      ctx.fillStyle = '#FFFBF5';
      ctx.fillRect(bx, by, 266, 76);
      ctx.strokeStyle = '#D8C7B0';
      ctx.strokeRect(bx, by, 266, 76);
      ctx.fillStyle = QUADRANT_META[qk].color;
      ctx.fillRect(bx, by, 5, 76);
      ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(qk.toUpperCase(), bx + 16, by + 26);
      ctx.fillStyle = '#1B1917';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText(`${rotation.quadrantCounts[qk]} tokens`, bx + 16, by + 60);
    });

    // Scatter Box
    const px = 48,
      py = 272,
      pw = W - 96,
      ph = 320;
    ctx.fillStyle = '#FFFBF5';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#CBB9A1';
    ctx.strokeRect(px, py, pw, ph);

    const mx = px + pw / 2;
    const my = py + ph / 2;
    ctx.fillStyle = 'rgba(15,107,88,0.06)';
    ctx.fillRect(mx, py, pw / 2, ph / 2);
    ctx.fillStyle = 'rgba(158,42,43,0.06)';
    ctx.fillRect(px, my, pw / 2, ph / 2);

    ctx.strokeStyle = '#1B1917';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(mx, py);
    ctx.lineTo(mx, py + ph);
    ctx.moveTo(px, my);
    ctx.lineTo(px + pw, my);
    ctx.stroke();
    ctx.setLineDash([]);

    rotation.tokens.slice(0, 45).forEach((t, idx) => {
      const cx = mx + (t.plotX / 42) * (pw / 2 - 28);
      const cy = my - (t.plotY / 28) * (ph / 2 - 24);
      ctx.beginPath();
      ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = SECTOR_COLORS[t.sector] || '#1B1917';
      ctx.fill();
      if (idx < 16) {
        ctx.fillStyle = '#1B1917';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(t.symbol, cx + 10, cy + 4);
      }
    });
  } else {
    const p = pool || study?.deepestPool || study?.pools?.[0];
    ctx.fillStyle = '#1B1917';
    ctx.font = '700 36px Georgia, serif';
    ctx.fillText(
      `${p?.name || 'Solana Liquidity Study'} · ${p?.dexGroup || 'Onchain DEX'}`,
      48,
      122
    );

    ctx.fillStyle = '#5A524B';
    ctx.font = '400 18px Georgia, serif';
    ctx.fillText(
      `Cohort: ${p?.cohort || 'Live'} (${p?.fragilityGrade || 'Empirical'}) · Pool ${p?.address ? p.address.slice(0, 8) + '…' + p.address.slice(-6) : ''}`,
      48,
      154
    );

    const kpis = [
      { label: 'SPOT PRICE (USD)', val: formatSpotPrice(p?.priceUsd), color: '#1B1917' },
      { label: 'EXITABLE RESERVE', val: formatCompactUsd(p?.reserveUsd), color: '#0F6B58' },
      { label: '24H DEX VOLUME', val: formatCompactUsd(p?.volume24hUsd), color: '#1D4ED8' },
      {
        label: 'PAPER-FDV / RESERVE',
        val: formatRatio(p?.paperFdvRatio),
        color: (p?.paperFdvRatio || 0) > 50 ? '#9E2A2B' : '#1B1917',
      },
    ];

    kpis.forEach((k, i) => {
      const bx = 48 + i * 282;
      const by = 176;
      ctx.fillStyle = '#FFFBF5';
      ctx.fillRect(bx, by, 266, 82);
      ctx.strokeStyle = '#D8C7B0';
      ctx.strokeRect(bx, by, 266, 82);
      ctx.fillStyle = '#6E6359';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(k.label, bx + 16, by + 26);
      ctx.fillStyle = k.color;
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText(k.val, bx + 16, by + 63);
    });

    // Draw 24h OHLCV Price Curve Box
    const px = 48,
      py = 278,
      pw = W - 96,
      ph = 314;
    ctx.fillStyle = '#FFFBF5';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#CBB9A1';
    ctx.strokeRect(px, py, pw, ph);

    if (candles && candles.length >= 2) {
      const minP = Math.min(...candles.map((c) => c.low));
      const maxP = Math.max(...candles.map((c) => c.high));
      const span = Math.max(minP * 0.001, maxP - minP);
      const maxV = Math.max(1, ...candles.map((c) => c.volumeUsd));
      const isUp = candles[candles.length - 1].close >= candles[0].open;
      const lineCol = isUp ? '#0F6B58' : '#9E2A2B';

      // Volume bars
      candles.forEach((c, i) => {
        const cx = px + 28 + (i / (candles.length - 1)) * (pw - 56);
        const bh = (c.volumeUsd / maxV) * 68;
        ctx.fillStyle = c.close >= c.open ? 'rgba(15,107,88,0.35)' : 'rgba(158,42,43,0.35)';
        ctx.fillRect(cx - 8, py + ph - 18 - bh, 16, bh);
      });

      // Price polyline
      ctx.beginPath();
      candles.forEach((c, i) => {
        const cx = px + 28 + (i / (candles.length - 1)) * (pw - 56);
        const cy = py + 210 - ((c.close - minP) / span) * 175;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (study?.cohorts) {
      study.cohorts.forEach((c, idx) => {
        const ry = py + 45 + idx * 64;
        ctx.fillStyle = '#1B1917';
        ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(c.label, px + 24, ry + 20);
        ctx.fillStyle = '#EFE3D3';
        ctx.fillRect(px + 320, ry + 4, 460, 22);
        ctx.fillStyle = '#0F6B58';
        ctx.fillRect(px + 320, ry + 4, (c.survivalRate25kPct / 100) * 460, 22);
        ctx.fillStyle = '#1B1917';
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillText(
          `${c.survivalRate25kPct.toFixed(0)}% ≥$25K · ${formatRatio(c.medianPaperFdvRatio)} FDV/Res`,
          px + 800,
          ry + 21
        );
      });
    }
  }

  // Mandatory CoinGecko Attribution Footer Watermark
  ctx.fillStyle = '#1B1917';
  ctx.fillRect(48, H - 62, W - 96, 1.2);
  ctx.fillStyle = '#0F6B58';
  ctx.beginPath();
  ctx.arc(60, H - 34, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1B1917';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Data powered by CoinGecko (https://www.coingecko.com)', 76, H - 29);

  ctx.fillStyle = '#5A524B';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('dicdoker-rgb.github.io/solpulse-atlas', W - 48, H - 29);
  ctx.textAlign = 'left';
}
