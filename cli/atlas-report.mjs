#!/usr/bin/env node
/**
 * ATLAS CLI Automated Solana Market & Liquidity Survival Report Generator
 * Usage:
 *   node cli/atlas-report.mjs --format markdown
 *   node cli/atlas-report.mjs --format json
 */

import { fetchAtlasDataset } from '../src/lib/coingecko.js';
import { fetchSolanaNetworkPulse } from '../src/lib/solana.js';
import {
  buildLiquidityStudy,
  computeNarrativeRotation,
  generateMarkdownReport,
  generateXThread,
} from '../src/lib/insights.js';

function parseArgs(argv) {
  const opts = { format: 'markdown' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--format' && argv[i + 1]) {
      opts.format = argv[i + 1].toLowerCase();
      i++;
    } else if (argv[i].startsWith('--format=')) {
      opts.format = argv[i].split('=')[1].toLowerCase();
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const apiConfig = {
    apiKey: process.env.COINGECKO_API_KEY || '',
    tier: process.env.COINGECKO_API_TIER || 'demo',
  };
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://solana-rpc.publicnode.com';

  const [dataset, solanaStats] = await Promise.all([
    fetchAtlasDataset({ apiConfig, forceRefresh: true }),
    fetchSolanaNetworkPulse(rpcUrl).catch(() => ({
      epoch: 0,
      absoluteSlot: 0,
      nonVoteTps: 0,
      totalTps: 0,
      avgSlotTimeMs: 400,
      epochProgressPct: 0,
    })),
  ]);

  const study = buildLiquidityStudy(dataset.pools);
  const rotation = computeNarrativeRotation(dataset.coins);
  const featuredPool =
    [...study.pools]
      .filter((p) => p.reserveUsd >= 25_000)
      .sort((a, b) => b.volume24hUsd - a.volume24hUsd)[0] || study.pools[0];

  if (opts.format === 'json') {
    const out = {
      generatedAt: new Date().toISOString(),
      attribution: 'Data powered by CoinGecko (https://www.coingecko.com)',
      sourceMode: dataset.sourceMode,
      solanaMainnet: solanaStats,
      liquiditySurvivalStudy: {
        sampledPoolCount: study.sampledPoolCount,
        totalReserveUsd: study.totalReserveUsd,
        totalVolume24hUsd: study.totalVolume24hUsd,
        overallMedianPaperFdv: study.overallMedianPaperFdv,
        overallSurvivalPct: study.overallSurvivalPct,
        editorialParagraphs: study.editorialParagraphs,
        cohorts: study.cohorts,
        venues: study.venues,
      },
      narrativeRotation: {
        solPriceUsd: rotation.solPriceUsd,
        benchmark7dPct: rotation.benchmark7dPct,
        quadrantCounts: rotation.quadrantCounts,
        sectors: rotation.sectors,
      },
      xThread: generateXThread({ study, rotation, solanaStats, featuredPool }),
    };
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    return;
  }

  const md = generateMarkdownReport({
    study,
    rotation,
    solanaStats,
    featuredPool,
    generatedAt: new Date().toISOString(),
  });
  process.stdout.write(md + '\n');
}

main().catch((err) => {
  console.error('ATLAS CLI Error:', err?.message || err);
  process.exit(1);
});
