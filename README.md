# ATLAS — The Solana Market & Liquidity Review

> **Solana DEX Liquidity Survival Study, 4-Quadrant Narrative Rotation & Live Newsletter Chart Embed Studio**  
> *Data powered by [CoinGecko](https://www.coingecko.com) ([Attribution Guide](https://brand.coingecko.com/resources/attribution-guide)) & live Solana Mainnet JSON-RPC.*

- **Live Web Publication & Studio:** [https://dicdoker-rgb.github.io/solpulse-atlas/](https://dicdoker-rgb.github.io/solpulse-atlas/)
- **Live Embeddable Pool Widget (`?embed=1`):** [https://dicdoker-rgb.github.io/solpulse-atlas/?embed=1&pool=Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE](https://dicdoker-rgb.github.io/solpulse-atlas/?embed=1&pool=Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE)
- **Live Embeddable Rotation Quadrant (`?embed=1&view=rotation`):** [https://dicdoker-rgb.github.io/solpulse-atlas/?embed=1&view=rotation](https://dicdoker-rgb.github.io/solpulse-atlas/?embed=1&view=rotation)

---

## Overview & Analytical Thesis

Raw crypto dashboards display token prices and headline Fully Diluted Valuations (FDV) as if every dollar of market cap is liquid. On high-velocity AMM chains like Solana, **headline FDV frequently sits atop thin or rapidly draining pool reserves**, while capital rotates across distinct sub-sectors faster than static weekly reports can capture.

**ATLAS** is a zero-build Financial Times / Economist-inspired data journalism publication, CLI newsletter generator, and live `<iframe ?embed=1>` studio that turns live CoinGecko Market, CoinGecko Onchain (GeckoTerminal), and Solana Mainnet RPC telemetry into three actionable media products:

1. **Data Story I — Solana DEX Liquidity Survival & Paper-FDV Fragility Study**
   - Computes the **Paper-FDV Illusion Ratio (`FDV_USD ÷ Exitable_Pool_Reserve_USD`)** across newly minted (`<24h`), early discovery (`1–7d`), seasoning (`7–30d`), and mature (`>30d`) Solana liquidity pools.
   - Measures the **Longevity Survival Cliff** (share of pools retaining `≥$25,000` in real liquidity vs. pools drained below `$1,000` despite heavy 24h volume).
   - Contrasts **Execution Flow vs. Resting Depth** across Raydium, Orca, Meteora, and PumpSwap, paired with a **dynamically synthesized 3-paragraph editorial lead** where every figure is computed live from the API payload (zero hardcoded prose numbers).

2. **Data Story II — Solana 4-Quadrant Narrative Rotation Graph (RRG)**
   - Categorizes top Solana ecosystem assets into six transparent sectors (`DEX & Perps`, `LST & Staking`, `AI & DePIN`, `Memecoins`, `Infra & Oracles`, `Payments & RWA`) while isolating passive `$1.00` pegged stablecoin float so alpha dispersion isn't compressed.
   - Plots **7-Day Relative Price Momentum vs. SOL** (`X-axis`) against **24-Hour Volume & Short-Term Impulse Acceleration** (`Y-axis`) across `Leading`, `Improving`, `Weakening`, and `Lagging` regimes.

3. **Shareable Media Tool — Live `?embed=1` Chart Widget, High-DPI PNG Card & 5-Post X Thread Studio**
   - Writers on Substack, Ghost, Mirror, or custom blogs can drop a live updating `<iframe src="https://dicdoker-rgb.github.io/solpulse-atlas/?embed=1&pool=...">` directly into articles so charts stay current after publishing.
   - Renders a **1200×675 High-DPI HTML5 `<canvas>` Research Card** (with embedded CoinGecko attribution watermark) for 1-click PNG export alongside a live data-computed **5-post X research thread** and **CLI Markdown newsletter**.

---

## Visual Walkthrough

### I. Liquidity Survival & Paper-FDV Fragility Broadsheet
![Liquidity Survival & FDV Fragility Study](./docs/screenshots/01-liquidity-survival-study.png)

### II. 4-Quadrant Solana Narrative Relative Rotation Graph
![Solana Narrative Rotation Quadrant](./docs/screenshots/02-narrative-rotation-quadrant.png)

### III. Live `?embed=1` Widget & High-DPI PNG Export Studio
![Live Embed & Social Export Studio](./docs/screenshots/03-live-embed-export-studio.png)

### IV. Standalone `?embed=1` Live Newsletter Widget View
![Standalone Live Embed Widget](./docs/screenshots/04-standalone-embed-widget.png)

---

## Live Embed Example (`?embed=1`)

Drop any Solana pool address or ecosystem view into an `<iframe>`:

```html
<iframe
  src="https://dicdoker-rgb.github.io/solpulse-atlas/?embed=1&pool=Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE"
  width="100%"
  height="420"
  style="border:1px solid #d6c7b2;border-radius:6px;background:#fff6ec;"
  loading="lazy"
  title="ATLAS Solana Live Market Chart (Powered by CoinGecko)"
></iframe>
```

---

## How CoinGecko API Is Used

ATLAS works **100% live out-of-the-box with zero API key required**, and also supports optional user-supplied **CoinGecko Demo** (`x-cg-demo-api-key` → `api.coingecko.com/api/v3`) or **CoinGecko Analyst / Pro** (`x-cg-pro-api-key` → `pro-api.coingecko.com/api/v3` & `/onchain`) keys via `sessionStorage` in the UI or `.env` in the CLI (`src/lib/coingecko.js`):

| Analytical Module | Endpoint Used | Purpose |
| :--- | :--- | :--- |
| **New Pool Survival Cohort (`<24h`)** | `/networks/solana/new_pools?include=base_token,dex` | Captures newly created Solana pools, initial reserves, FDV, and early drain rates |
| **Trending Pool Velocity** | `/networks/solana/trending_pools?include=base_token,dex` | Captures high-attention Solana pools and 24h buy/sell transaction skew |
| **Venue Depth Cross-Section** | `/networks/solana/dexes/{raydium,orca}/pools` & `/networks/solana/pools` | Builds a balanced cross-venue sample spanning Raydium, Orca, Meteora, and PumpSwap |
| **Intraday Pool Microstructure** | `/networks/solana/pools/{pool_address}/ohlcv/hour?limit=24` | Powers the 24-hour hourly OHLCV price & volume histogram in the Spotlight & `?embed=1` widget |
| **Narrative Rotation Quadrant** | `/coins/markets?vs_currency=usd&category=solana-ecosystem&per_page=140&price_change_percentage=1h,24h,7d` | Computes 7d relative alpha vs. SOL, 24h volume/MCap turnover acceleration, and pegged quote float |

**Attribution:** All views, chart footers, `?embed=1` widgets, exported 1200×675 PNG cards, X threads, and CLI Markdown dispatches prominently credit **Data powered by [CoinGecko](https://www.coingecko.com)** per the [CoinGecko Brand & Attribution Guide](https://brand.coingecko.com/resources/attribution-guide).

---

## How Solana Is Used

`src/lib/solana.js` queries CORS-enabled Solana Mainnet JSON-RPC (`https://solana-rpc.publicnode.com`) directly from both browser and CLI:

1. **Live Non-Vote Throughput & Slot Cadence (`getRecentPerformanceSamples`)**: Computes live **Non-Vote TPS**, average slot duration (`ms`), and network execution load woven into the masthead wire, KPI strip, and CLI report.
2. **Epoch Progress (`getEpochInfo`)**: Tracks current Solana Mainnet epoch, absolute slot height, and intra-epoch completion percentage.
3. **On-Chain SPL / Token-2022 Mint Security Audit (`getAccountInfo` with `jsonParsed`)**: When inspecting any pool in the Fragility Ledger, ATLAS queries the base token's on-chain mint account on Solana Mainnet to verify whether **Mint Authority** and **Freeze Authority** are revoked (`✓ REVOKED` vs `⚠ ACTIVE`) alongside token program (`SPL Token` vs `Token-2022`) and decimals.

---

## Quick Start (Local Server, CLI Report & Unit Tests)

Requires **Node.js 20+** (zero `npm install` dependencies required — pure ES modules):

```bash
# 1. Clone repository
git clone https://github.com/dicdoker-rgb/solpulse-atlas.git
cd solpulse-atlas

# 2. (Optional) Configure CoinGecko API key or custom Solana RPC
cp .env.example .env

# 3. Run unit test suite (FDV/Reserve math, cohorts, RRG quadrants, Solana TPS, embed URLs)
npm test

# 4. Generate a live Solana Market & Liquidity Survival Markdown newsletter in terminal
npm run report
# or JSON output for downstream automation / bots:
npm run report:json

# 5. Launch local web publication & studio at http://127.0.0.1:4174/
npm start
```

---

## Project Structure

```text
solpulse-atlas/
├── index.html                  # Broadsheet UI + ?embed=1 widget shell
├── styles.css                  # FT / Economist warm newsprint editorial design system
├── server.mjs                  # Zero-dependency local static HTTP server
├── cli/
│   └── atlas-report.mjs        # Automated Markdown & JSON Solana newsletter CLI
├── src/
│   ├── app.js                  # Interactive application controller & ?embed=1 router
│   ├── lib/
│   │   ├── coingecko.js        # CoinGecko v3 / Pro + Onchain v2 live client & cache
│   │   ├── solana.js           # Solana Mainnet JSON-RPC throughput & SPL mint auditor
│   │   └── insights.js         # Pure empirical metrics, RRG math & prose synthesizer
│   ├── ui/
│   │   └── charts.js           # Custom SVG data visualizations & 1200x675 Canvas exporter
│   └── data/
│       └── fallback-snapshot.js# Verified snapshot fallback if offline or 429 throttled
├── tests/
│   └── insights.test.mjs       # node --test empirical unit test suite
└── docs/screenshots/           # High-resolution 1400x1000 application screenshots
```

## License

MIT — Data powered by [CoinGecko](https://www.coingecko.com).
