import {
  buildEmbedSnippet,
  buildEmbedUrl,
  buildLiquidityStudy,
  computeNarrativeRotation,
  computePoolFragility,
  formatCompactUsd,
  formatPct,
  formatRatio,
  generateMarkdownReport,
  generateXThread,
  SECTOR_ORDER,
} from './lib/insights.js';
import {
  fetchAtlasDataset,
  fetchPoolOhlcv,
  fetchSinglePool,
  getSavedApiConfig,
  saveApiConfig,
} from './lib/coingecko.js';
import { fetchSolanaMintAudit, fetchSolanaNetworkPulse } from './lib/solana.js';
import {
  drawResearchCardCanvas,
  formatSpotPrice,
  renderCohortFragilitySvg,
  renderPoolOhlcvSvg,
  renderRotationQuadrantSvg,
  renderVenueShareSvg,
} from './ui/charts.js';

const CANONICAL_PAGES_URL = 'https://dicdoker-rgb.github.io/solpulse-atlas/';

const state = {
  activeTab: 'survival',
  cohortFilter: 'ALL',
  sectorFilter: 'ALL',
  selectedPoolAddress: '',
  selectedPoolCandles: [],
  selectedMintAudit: null,
  selectedTokenId: 'solana',
  studioView: 'pool',
  studioPoolAddress: '',
  studioCandles: [],
  dataset: null,
  study: null,
  rotation: null,
  solanaStats: {
    epoch: 0,
    absoluteSlot: 0,
    nonVoteTps: 0,
    totalTps: 0,
    avgSlotTimeMs: 400,
    epochProgressPct: 0,
  },
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getRuntimeBaseUrl() {
  const href = window.location.href.split('?')[0].split('#')[0];
  return href.endsWith('.html') ? href.replace(/index\.html$/, '') : href;
}

/**
 * Dedicated `?embed=1` compact live newsletter widget renderer.
 */
async function bootEmbedMode(params) {
  document.body.classList.add('embed-mode');
  const pubRoot = document.getElementById('publication-root');
  const embedRoot = document.getElementById('embed-root');
  if (pubRoot) pubRoot.hidden = true;
  if (embedRoot) embedRoot.hidden = false;

  const view = params.get('view') || 'pool';
  const targetPoolAddr = params.get('pool') || '';
  const apiConfig = getSavedApiConfig();

  embedRoot.innerHTML = `
    <div class="embed-shell">
      <div class="embed-top">
        <h1 class="embed-title">ATLAS · Loading Live Solana Telemetry…</h1>
        <span class="mono" style="font-size:11px;color:#6E6359;">CoinGecko Live</span>
      </div>
    </div>
  `;

  if (view === 'rotation' || view === 'fragility') {
    const dataset = await fetchAtlasDataset({ apiConfig });
    const study = buildLiquidityStudy(dataset.pools);
    const rotation = computeNarrativeRotation(dataset.coins);

    if (view === 'rotation') {
      embedRoot.innerHTML = `
        <div class="embed-shell">
          <div>
            <div class="embed-top">
              <div>
                <div class="kicker" style="margin:0;">ATLAS LIVE EMBED · SOLANA ECOSYSTEM</div>
                <h1 class="embed-title">4-Quadrant Narrative Rotation (vs. SOL ${esc(formatPct(rotation.benchmark7dPct))} 7d)</h1>
              </div>
              <span class="mono" style="font-size:11px;color:#0F6B58;">● LIVE</span>
            </div>
            <div class="embed-kpis">
              <div class="embed-kpi"><div class="lbl">Leading</div><div class="val" style="color:#0F6B58;">${rotation.quadrantCounts.Leading}</div></div>
              <div class="embed-kpi"><div class="lbl">Improving</div><div class="val" style="color:#1D4ED8;">${rotation.quadrantCounts.Improving}</div></div>
              <div class="embed-kpi"><div class="lbl">Weakening</div><div class="val" style="color:#B45309;">${rotation.quadrantCounts.Weakening}</div></div>
              <div class="embed-kpi"><div class="lbl">Lagging</div><div class="val" style="color:#9E2A2B;">${rotation.quadrantCounts.Lagging}</div></div>
            </div>
            ${renderRotationQuadrantSvg(rotation.tokens, 'solana', 'ALL')}
          </div>
          <div class="embed-foot">
            <span>Data powered by <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer"><strong>CoinGecko</strong></a></span>
            <a href="${CANONICAL_PAGES_URL}?tab=rotation" target="_blank" rel="noopener noreferrer">Open Full Study ↗</a>
          </div>
        </div>
      `;
    } else {
      embedRoot.innerHTML = `
        <div class="embed-shell">
          <div>
            <div class="embed-top">
              <div>
                <div class="kicker" style="margin:0;">ATLAS LIVE EMBED · ${study.sampledPoolCount} SOLANA POOLS</div>
                <h1 class="embed-title">Solana Liquidity Survival &amp; Paper-FDV Multiple</h1>
              </div>
              <span class="mono" style="font-size:11px;color:#0F6B58;">● LIVE</span>
            </div>
            <div class="embed-kpis">
              <div class="embed-kpi"><div class="lbl">24h Sample Vol</div><div class="val">${esc(formatCompactUsd(study.totalVolume24hUsd))}</div></div>
              <div class="embed-kpi"><div class="lbl">Real Reserves</div><div class="val">${esc(formatCompactUsd(study.totalReserveUsd))}</div></div>
              <div class="embed-kpi"><div class="lbl">Median FDV/Res</div><div class="val" style="color:#9E2A2B;">${esc(formatRatio(study.overallMedianPaperFdv))}</div></div>
              <div class="embed-kpi"><div class="lbl">Survival ≥$25K</div><div class="val" style="color:#0F6B58;">${study.overallSurvivalPct.toFixed(0)}%</div></div>
            </div>
            ${renderCohortFragilitySvg(study.cohorts)}
          </div>
          <div class="embed-foot">
            <span>Data powered by <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer"><strong>CoinGecko</strong></a></span>
            <a href="${CANONICAL_PAGES_URL}" target="_blank" rel="noopener noreferrer">Open Full Study ↗</a>
          </div>
        </div>
      `;
    }
    return;
  }

  // Pool-specific live embed
  let rawPool = targetPoolAddr ? await fetchSinglePool(targetPoolAddr, apiConfig) : null;
  if (!rawPool) {
    const dataset = await fetchAtlasDataset({ apiConfig });
    rawPool = dataset.pools[0];
  }
  const pool = computePoolFragility(rawPool);
  const candles = await fetchPoolOhlcv(pool.address, apiConfig, 24);

  embedRoot.innerHTML = `
    <div class="embed-shell">
      <div>
        <div class="embed-top">
          <div>
            <div class="kicker" style="margin:0;">ATLAS LIVE SOLANA POOL · ${esc(pool.dexGroup.toUpperCase())} (${esc(pool.cohort)})</div>
            <h1 class="embed-title">${esc(pool.name)}</h1>
          </div>
          <span class="mono" style="font-size:11px;color:#0F6B58;">● LIVE 24H OHLCV</span>
        </div>
        <div class="embed-kpis">
          <div class="embed-kpi"><div class="lbl">Spot Price</div><div class="val">${esc(formatSpotPrice(pool.priceUsd))}</div></div>
          <div class="embed-kpi"><div class="lbl">Exitable Reserve</div><div class="val" style="color:#0F6B58;">${esc(formatCompactUsd(pool.reserveUsd))}</div></div>
          <div class="embed-kpi"><div class="lbl">24h DEX Volume</div><div class="val">${esc(formatCompactUsd(pool.volume24hUsd))}</div></div>
          <div class="embed-kpi"><div class="lbl">Paper-FDV / Res</div><div class="val" style="color:${(pool.paperFdvRatio || 0) > 40 ? '#9E2A2B' : '#1B1917'};">${esc(formatRatio(pool.paperFdvRatio))}</div></div>
        </div>
        ${renderPoolOhlcvSvg(candles, pool)}
      </div>
      <div class="embed-foot">
        <span>Data powered by <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer"><strong>CoinGecko</strong></a> · Pool <code>${esc(pool.address.slice(0, 6))}…${esc(pool.address.slice(-4))}</code></span>
        <a href="${CANONICAL_PAGES_URL}" target="_blank" rel="noopener noreferrer">Open ATLAS Studio ↗</a>
      </div>
    </div>
  `;
}

function setActiveTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isMatch = btn.dataset.tab === tabName;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', String(isMatch));
  });
  ['survival', 'rotation', 'studio'].forEach((id) => {
    const panel = document.getElementById(`panel-${id}`);
    if (panel) panel.hidden = id !== tabName;
  });
  if (tabName === 'studio') {
    refreshStudioOutputs();
  }
}

function renderHeaderWire() {
  const { solanaStats, study, rotation, dataset } = state;
  const epochEl = document.getElementById('wire-epoch');
  const tpsEl = document.getElementById('wire-tps');
  const solEl = document.getElementById('wire-sol');
  const poolsEl = document.getElementById('wire-pools');
  const tsEl = document.getElementById('masthead-timestamp');
  const modeEl = document.getElementById('masthead-source-mode');

  if (epochEl && solanaStats.epoch) {
    epochEl.textContent = `EPOCH ${solanaStats.epoch} (${solanaStats.epochProgressPct.toFixed(1)}%) · SLOT ${solanaStats.absoluteSlot.toLocaleString('en-US')}`;
  }
  if (tpsEl && solanaStats.nonVoteTps) {
    tpsEl.textContent = `${Math.round(solanaStats.nonVoteTps).toLocaleString('en-US')} NON-VOTE TX/S (${Math.round(solanaStats.avgSlotTimeMs)}ms SLOT)`;
  }
  if (solEl && rotation?.solPriceUsd) {
    solEl.textContent = `SOL $${rotation.solPriceUsd.toFixed(2)} (${formatPct(rotation.benchmark7dPct)} 7d)`;
  }
  if (poolsEl && study) {
    poolsEl.textContent = `SAMPLE ${study.sampledPoolCount} POOLS · ${rotation?.tokens?.length || 0} TOKENS`;
  }
  if (tsEl && dataset) {
    const tag = dataset.sourceMode === 'live' ? 'LIVE TELEMETRY' : 'SNAPSHOT FALLBACK';
    tsEl.textContent = `${tag} · ${dataset.fetchedAt.replace('T', ' ').slice(0, 19)} UTC`;
  }
  if (modeEl && dataset) {
    modeEl.textContent = dataset.providerLabel.toUpperCase();
  }
}

function renderSurvivalPanel() {
  const { study, solanaStats } = state;
  if (!study) return;

  const kpisEl = document.getElementById('survival-kpis');
  kpisEl.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Sampled 24h DEX Volume</div>
      <div class="kpi-value">${esc(formatCompactUsd(study.totalVolume24hUsd))}</div>
      <div class="kpi-sub">Across ${study.sampledPoolCount} live Solana pools</div>
    </div>
    <div class="kpi-card emerald">
      <div class="kpi-label">Exitable Pool Reserves</div>
      <div class="kpi-value">${esc(formatCompactUsd(study.totalReserveUsd))}</div>
      <div class="kpi-sub">${esc(formatRatio(study.overallTurnover))} daily reserve velocity</div>
    </div>
    <div class="kpi-card crimson">
      <div class="kpi-label">Median Paper-FDV / Reserve</div>
      <div class="kpi-value">${esc(formatRatio(study.overallMedianPaperFdv))}</div>
      <div class="kpi-sub">Headline FDV per $1.00 pool liquidity</div>
    </div>
    <div class="kpi-card cobalt">
      <div class="kpi-label">Liquidity Survival ≥$25K</div>
      <div class="kpi-value">${study.overallSurvivalPct.toFixed(1)}%</div>
      <div class="kpi-sub">${study.survived25kCount} survived · ${study.drainedCount} drained (&lt;$1K)</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Solana Non-Vote Throughput</div>
      <div class="kpi-value">${solanaStats.nonVoteTps ? Math.round(solanaStats.nonVoteTps).toLocaleString('en-US') : '—'} <span style="font-size:13px;">tx/s</span></div>
      <div class="kpi-sub">Epoch ${solanaStats.epoch || '—'} · ${Math.round(solanaStats.avgSlotTimeMs || 400)}ms avg slot</div>
    </div>
  `;

  const proseEl = document.getElementById('survival-editorial');
  proseEl.innerHTML = study.editorialParagraphs.map((p) => `<p>${esc(p)}</p>`).join('');

  document.getElementById('chart-cohort-fragility').innerHTML = renderCohortFragilitySvg(study.cohorts);
  document.getElementById('chart-venue-share').innerHTML = renderVenueShareSvg(study.venues);

  renderPoolLedgerTable();
}

function renderPoolLedgerTable() {
  const { study, cohortFilter, selectedPoolAddress } = state;
  if (!study) return;

  const filtered =
    cohortFilter === 'ALL'
      ? study.pools
      : study.pools.filter((p) => p.cohort === cohortFilter);

  const sorted = [...filtered].sort((a, b) => b.volume24hUsd - a.volume24hUsd).slice(0, 45);

  const tbody = document.getElementById('pool-ledger-tbody');
  tbody.innerHTML = sorted
    .map((p) => {
      const gradeKey = p.fragilityGrade === 'Paper Illusion' ? 'Illusion' : p.fragilityGrade;
      const selClass = p.address === selectedPoolAddress ? 'selected-row' : '';
      return `
        <tr class="${selClass}" data-pool-address="${esc(p.address)}">
          <td>
            <strong>${esc(p.name)}</strong>
            <div style="font-size:11px;color:var(--ink-muted);">${esc(p.dexGroup)} · Buy ${p.buySharePct.toFixed(0)}%</div>
          </td>
          <td class="mono">${esc(p.cohort)}</td>
          <td class="num">${esc(formatCompactUsd(p.reserveUsd))}</td>
          <td class="num">${esc(formatCompactUsd(p.volume24hUsd))}</td>
          <td class="num"><strong>${esc(formatRatio(p.paperFdvRatio))}</strong></td>
          <td><span class="grade-tag grade-${esc(gradeKey)}">${esc(p.fragilityGrade)}</span></td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('tr[data-pool-address]').forEach((row) => {
    row.addEventListener('click', () => {
      selectSpotlightPool(row.dataset.poolAddress);
    });
  });
}

async function selectSpotlightPool(poolAddress) {
  if (!state.study) return;
  const pool =
    state.study.pools.find((p) => p.address === poolAddress) || state.study.pools[0];
  if (!pool) return;

  state.selectedPoolAddress = pool.address;
  renderPoolLedgerTable();

  document.getElementById('spotlight-pool-title').textContent =
    `${pool.name} (${pool.dexGroup} · ${pool.cohort})`;
  document.getElementById('spotlight-pool-meta').textContent =
    `Pool ${pool.address.slice(0, 8)}…${pool.address.slice(-6)} · Spot ${formatSpotPrice(pool.priceUsd)} · FDV/Reserve ${formatRatio(pool.paperFdvRatio)}`;

  const apiConfig = getSavedApiConfig();
  const [candles, mintAudit] = await Promise.all([
    fetchPoolOhlcv(pool.address, apiConfig, 24),
    fetchSolanaMintAudit(pool.baseMint).catch(() => null),
  ]);

  state.selectedPoolCandles = candles;
  state.selectedMintAudit = mintAudit;

  document.getElementById('chart-pool-ohlcv').innerHTML = renderPoolOhlcvSvg(candles, pool);

  const auditEl = document.getElementById('spotlight-mint-audit');
  if (mintAudit) {
    auditEl.innerHTML = `
      <div>
        <div class="field-label">Token Program</div>
        <div class="mono"><strong>${esc(mintAudit.programLabel)}</strong> (${mintAudit.decimals} dec)</div>
      </div>
      <div>
        <div class="field-label">Mint Authority</div>
        <span class="audit-pill ${mintAudit.mintAuthorityRevoked ? 'audit-ok' : 'audit-warn'}">
          ${mintAudit.mintAuthorityRevoked ? '✓ REVOKED' : '⚠ ACTIVE'}
        </span>
      </div>
      <div>
        <div class="field-label">Freeze Authority</div>
        <span class="audit-pill ${mintAudit.freezeAuthorityRevoked ? 'audit-ok' : 'audit-warn'}">
          ${mintAudit.freezeAuthorityRevoked ? '✓ REVOKED' : '⚠ ACTIVE'}
        </span>
      </div>
      <div>
        <div class="field-label">Paper-FDV Ratio</div>
        <div class="mono"><strong>${esc(formatRatio(pool.paperFdvRatio))}</strong> (${esc(pool.fragilityGrade)})</div>
      </div>
    `;
  } else {
    auditEl.innerHTML = `
      <div><div class="field-label">Pool Reserve</div><div class="mono"><strong>${esc(formatCompactUsd(pool.reserveUsd))}</strong></div></div>
      <div><div class="field-label">24h Volume</div><div class="mono"><strong>${esc(formatCompactUsd(pool.volume24hUsd))}</strong></div></div>
      <div><div class="field-label">24h Tx Flow</div><div class="mono">${pool.buys24h}B / ${pool.sells24h}S</div></div>
      <div><div class="field-label">FDV / Reserve</div><div class="mono"><strong>${esc(formatRatio(pool.paperFdvRatio))}</strong></div></div>
    `;
  }
}

function renderRotationPanel() {
  const { rotation, sectorFilter, selectedTokenId } = state;
  if (!rotation) return;

  document.getElementById('rotation-kpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">SOL 7d Benchmark</div>
      <div class="kpi-value">${esc(formatPct(rotation.benchmark7dPct))}</div>
      <div class="kpi-sub">Spot $${rotation.solPriceUsd.toFixed(2)} USD</div>
    </div>
    <div class="kpi-card emerald">
      <div class="kpi-label">Leading Quadrant ↗</div>
      <div class="kpi-value">${rotation.quadrantCounts.Leading} <span style="font-size:13px;">assets</span></div>
      <div class="kpi-sub">+7d vs SOL &amp; +Volume Pulse</div>
    </div>
    <div class="kpi-card cobalt">
      <div class="kpi-label">Improving Quadrant ↖</div>
      <div class="kpi-value">${rotation.quadrantCounts.Improving} <span style="font-size:13px;">assets</span></div>
      <div class="kpi-sub">−7d vs SOL &amp; +Volume Pulse</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Weakening / Lagging</div>
      <div class="kpi-value">${rotation.quadrantCounts.Weakening} / ${rotation.quadrantCounts.Lagging}</div>
      <div class="kpi-sub">Decelerating 24h turnover</div>
    </div>
    <div class="kpi-card crimson">
      <div class="kpi-label">Pegged Quote Float</div>
      <div class="kpi-value">${esc(formatCompactUsd(rotation.stablecoinMcapUsd))}</div>
      <div class="kpi-sub">Filtered from alpha scatter</div>
    </div>
  `;

  // Sector filter pills
  const pillsWrap = document.getElementById('sector-filter-pills');
  const allSectors = ['ALL', ...SECTOR_ORDER.filter((s) => rotation.sectors.some((x) => x.sector === s))];
  pillsWrap.innerHTML = allSectors
    .map(
      (sec) =>
        `<button type="button" class="pill-btn ${sectorFilter === sec ? 'active' : ''}" data-sector="${esc(sec)}">${sec === 'ALL' ? 'All Sectors' : esc(sec)}</button>`
    )
    .join('');

  pillsWrap.querySelectorAll('button[data-sector]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.sectorFilter = btn.dataset.sector;
      renderRotationPanel();
    });
  });

  // Scatter chart
  const chartWrap = document.getElementById('chart-rotation-quadrant');
  chartWrap.innerHTML = renderRotationQuadrantSvg(rotation.tokens, selectedTokenId, sectorFilter);
  chartWrap.querySelectorAll('.rrg-node').forEach((node) => {
    node.addEventListener('click', () => {
      state.selectedTokenId = node.dataset.tokenId;
      renderRotationPanel();
    });
  });

  document.getElementById('rotation-editorial-summary').textContent = rotation.rotationSummary;

  const tok =
    rotation.tokens.find((t) => t.id === selectedTokenId) || rotation.tokens[0];
  if (tok) {
    document.getElementById('selected-token-card').innerHTML = `
      <div>
        <div class="field-label">Selected Token</div>
        <div><strong>${esc(tok.name)} (${esc(tok.symbol)})</strong> · ${esc(tok.sector)}</div>
      </div>
      <div>
        <div class="field-label">Rotation Quadrant</div>
        <div class="mono"><strong>${esc(tok.quadrant)}</strong> (${esc(formatSpotPrice(tok.priceUsd))})</div>
      </div>
      <div>
        <div class="field-label">7d Alpha vs SOL</div>
        <div class="mono"><strong>${esc(formatPct(tok.relMomentum7d))}</strong> (Raw 7d ${esc(formatPct(tok.chg7dPct))})</div>
      </div>
      <div>
        <div class="field-label">24h Vol / MCap</div>
        <div class="mono"><strong>${tok.volToMcapPct.toFixed(1)}%</strong> (${esc(formatCompactUsd(tok.volume24hUsd))})</div>
      </div>
    `;
  }

  // Sector scorecard table
  document.getElementById('sector-scorecard-tbody').innerHTML = rotation.sectors
    .map((s) => {
      const qGrade =
        s.quadrant === 'Leading'
          ? 'Resilient'
          : s.quadrant === 'Improving'
            ? 'Moderate'
            : s.quadrant === 'Weakening'
              ? 'Fragile'
              : 'Drained';
      return `
        <tr data-sector-row="${esc(s.sector)}">
          <td>
            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${s.color};margin-right:6px;"></span>
            <strong>${esc(s.sector)}</strong>
          </td>
          <td class="num">${s.tokenCount}</td>
          <td class="num">${esc(formatPct(s.avgRelMomentum7d))}</td>
          <td class="num">${esc(formatCompactUsd(s.totalVolume24hUsd))}</td>
          <td><span class="grade-tag grade-${qGrade}">${esc(s.quadrant)}</span></td>
        </tr>
      `;
    })
    .join('');
}

function populateStudioPoolPicker() {
  const { study } = state;
  if (!study) return;
  const sel = document.getElementById('studio-pool-select');
  const candidates = [...study.pools]
    .filter((p) => p.reserveUsd >= 5000)
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
    .slice(0, 28);

  if (!state.studioPoolAddress && candidates[0]) {
    state.studioPoolAddress = candidates[0].address;
  }

  sel.innerHTML = candidates
    .map(
      (p) =>
        `<option value="${esc(p.address)}" ${p.address === state.studioPoolAddress ? 'selected' : ''}>${esc(p.name)} · ${esc(p.dexGroup)} (Res ${esc(formatCompactUsd(p.reserveUsd))})</option>`
    )
    .join('');
}

async function refreshStudioOutputs() {
  const { study, rotation, solanaStats, studioView, studioPoolAddress } = state;
  if (!study || !rotation) return;

  const pickerWrap = document.getElementById('studio-pool-picker-wrap');
  pickerWrap.style.opacity = studioView === 'pool' ? '1' : '0.45';

  const pool =
    study.pools.find((p) => p.address === studioPoolAddress) || study.pools[0];

  // Canonical snippet uses deployed GitHub Pages URL for copy-pasting into Substack/Ghost,
  // while live iframe preview loads from current runtime origin so local dev & Pages both work seamlessly.
  const snippetHtml = buildEmbedSnippet(CANONICAL_PAGES_URL, {
    view: studioView,
    poolAddress: pool?.address || '',
  });
  document.getElementById('studio-iframe-code').value = snippetHtml;

  const previewUrl = buildEmbedUrl(getRuntimeBaseUrl(), {
    view: studioView,
    poolAddress: pool?.address || '',
  });
  const iframe = document.getElementById('studio-live-iframe');
  if (iframe && iframe.dataset.currentSrc !== previewUrl) {
    iframe.dataset.currentSrc = previewUrl;
    iframe.src = previewUrl;
    iframe.height = studioView === 'rotation' ? '435' : '350';
  }

  if (studioView === 'pool' && pool) {
    state.studioCandles = await fetchPoolOhlcv(pool.address, getSavedApiConfig(), 24);
  }

  drawResearchCardCanvas(document.getElementById('studio-export-canvas'), {
    view: studioView,
    pool,
    candles: state.studioCandles,
    study,
    rotation,
    solanaStats,
  });

  // 5-post X Thread
  const posts = generateXThread({
    study,
    rotation,
    solanaStats,
    featuredPool: pool,
    liveUrl: CANONICAL_PAGES_URL,
  });
  document.getElementById('studio-thread-list').innerHTML = posts
    .map((txt) => `<div class="thread-card">${esc(txt)}</div>`)
    .join('');
}

function flashStatus(msg) {
  const el = document.getElementById('studio-copy-status');
  if (!el) return;
  el.textContent = msg;
  setTimeout(() => {
    if (el.textContent === msg) el.textContent = '';
  }, 3800);
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    flashStatus(`✓ Copied ${label} to clipboard`);
  } catch {
    flashStatus(`✓ Prepared ${label}`);
  }
}

async function loadAllData(forceRefresh = false) {
  const apiConfig = getSavedApiConfig();
  const [dataset, solanaPulse] = await Promise.all([
    fetchAtlasDataset({ apiConfig, forceRefresh }),
    fetchSolanaNetworkPulse().catch(() => state.solanaStats),
  ]);

  state.dataset = dataset;
  state.solanaStats = solanaPulse;
  state.study = buildLiquidityStudy(dataset.pools);
  state.rotation = computeNarrativeRotation(dataset.coins);

  // Pick a compelling default spotlight pool with real liquidity & volume so OHLCV chart is rich
  const defaultPool =
    [...state.study.pools]
      .filter((p) => p.reserveUsd >= 25_000 && p.volume24hUsd >= 50_000)
      .sort((a, b) => b.volume24hUsd - a.volume24hUsd)[0] || state.study.pools[0];

  if (!state.selectedPoolAddress && defaultPool) {
    state.selectedPoolAddress = defaultPool.address;
  }
  if (!state.studioPoolAddress && defaultPool) {
    state.studioPoolAddress = defaultPool.address;
  }

  renderHeaderWire();
  renderSurvivalPanel();
  renderRotationPanel();
  populateStudioPoolPicker();

  if (state.selectedPoolAddress) {
    await selectSpotlightPool(state.selectedPoolAddress);
  }
  if (state.activeTab === 'studio') {
    await refreshStudioOutputs();
  }
}

function wireInteractions() {
  // Section tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  });

  // Cohort filter pills
  document.querySelectorAll('#cohort-filter-pills button[data-cohort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cohortFilter = btn.dataset.cohort;
      document
        .querySelectorAll('#cohort-filter-pills button')
        .forEach((b) => b.classList.toggle('active', b === btn));
      renderPoolLedgerTable();
    });
  });

  // Send selected pool to Studio
  document.getElementById('btn-send-to-studio')?.addEventListener('click', () => {
    state.studioView = 'pool';
    state.studioPoolAddress = state.selectedPoolAddress;
    document.getElementById('studio-view-select').value = 'pool';
    populateStudioPoolPicker();
    setActiveTab('studio');
  });

  // Studio selectors
  document.getElementById('studio-view-select')?.addEventListener('change', (e) => {
    state.studioView = e.target.value;
    refreshStudioOutputs();
  });
  document.getElementById('studio-pool-select')?.addEventListener('change', (e) => {
    state.studioPoolAddress = e.target.value;
    refreshStudioOutputs();
  });

  // Studio actions
  document.getElementById('btn-copy-iframe')?.addEventListener('click', () => {
    copyText(document.getElementById('studio-iframe-code').value, '<iframe> HTML snippet');
  });

  document.getElementById('btn-open-embed-tab')?.addEventListener('click', () => {
    const url = buildEmbedUrl(getRuntimeBaseUrl(), {
      view: state.studioView,
      poolAddress: state.studioPoolAddress,
    });
    window.open(url, '_blank', 'noopener');
  });

  document.getElementById('btn-download-png')?.addEventListener('click', () => {
    const canvas = document.getElementById('studio-export-canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `atlas-solana-${state.studioView}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    flashStatus('✓ Downloaded 1200×675 High-DPI PNG Research Card');
  });

  document.getElementById('btn-copy-thread')?.addEventListener('click', () => {
    const pool =
      state.study?.pools.find((p) => p.address === state.studioPoolAddress) ||
      state.study?.pools[0];
    const posts = generateXThread({
      study: state.study,
      rotation: state.rotation,
      solanaStats: state.solanaStats,
      featuredPool: pool,
      liveUrl: CANONICAL_PAGES_URL,
    });
    copyText(posts.join('\n\n---\n\n'), '5-post X research thread');
  });

  document.getElementById('btn-copy-markdown')?.addEventListener('click', () => {
    const pool =
      state.study?.pools.find((p) => p.address === state.studioPoolAddress) ||
      state.study?.pools[0];
    const md = generateMarkdownReport({
      study: state.study,
      rotation: state.rotation,
      solanaStats: state.solanaStats,
      featuredPool: pool,
      liveUrl: CANONICAL_PAGES_URL,
    });
    copyText(md, 'Markdown Newsletter Edition');
  });

  // API Key Drawer
  const drawer = document.getElementById('api-drawer');
  const saved = getSavedApiConfig();
  if (saved.apiKey) {
    document.getElementById('input-cg-key').value = saved.apiKey;
    document.getElementById('select-cg-tier').value = saved.tier;
  }

  document.getElementById('btn-toggle-api')?.addEventListener('click', () => {
    drawer.hidden = !drawer.hidden;
  });

  document.getElementById('btn-save-key')?.addEventListener('click', () => {
    const apiKey = document.getElementById('input-cg-key').value.trim();
    const tier = document.getElementById('select-cg-tier').value;
    saveApiConfig({ apiKey, tier });
    drawer.hidden = true;
    loadAllData(true);
  });

  document.getElementById('btn-clear-key')?.addEventListener('click', () => {
    document.getElementById('input-cg-key').value = '';
    saveApiConfig({ apiKey: '', tier: 'demo' });
    drawer.hidden = true;
    loadAllData(true);
  });

  document.getElementById('btn-refresh-live')?.addEventListener('click', () => {
    loadAllData(true);
  });
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('embed') === '1') {
    await bootEmbedMode(params);
    return;
  }

  const initialTab = params.get('tab');
  if (initialTab && ['survival', 'rotation', 'studio'].includes(initialTab)) {
    setActiveTab(initialTab);
  }

  wireInteractions();
  await loadAllData(false);
}

init();
