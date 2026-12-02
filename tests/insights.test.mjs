import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bucketPoolCohort,
  buildEmbedSnippet,
  buildEmbedUrl,
  buildLiquidityStudy,
  classifySolanaSector,
  computeNarrativeRotation,
  computePoolFragility,
  computeSolanaThroughput,
  generateXThread,
} from '../src/lib/insights.js';

const NOW_MS = Date.parse('2026-12-02T12:00:00Z');

test('bucketPoolCohort accurately buckets <24h, 1-7d, 7-30d, and >30d pools', () => {
  assert.equal(bucketPoolCohort(0.5), '<24h');
  assert.equal(bucketPoolCohort(23.9), '<24h');
  assert.equal(bucketPoolCohort(24), '1-7d');
  assert.equal(bucketPoolCohort(24 * 6.5), '1-7d');
  assert.equal(bucketPoolCohort(24 * 10), '7-30d');
  assert.equal(bucketPoolCohort(24 * 45), '>30d');
});

test('computePoolFragility computes Paper-FDV Illusion Ratio, survival, and drain status', () => {
  const fragilePool = computePoolFragility(
    {
      address: 'PoolFragile111',
      name: 'MEME / SOL',
      dexId: 'pumpswap',
      reserveUsd: 12_000,
      fdvUsd: 2_400_000,
      volume24hUsd: 480_000,
      buys24h: 600,
      sells24h: 400,
      createdAt: '2026-12-02T06:00:00Z',
    },
    NOW_MS
  );

  assert.equal(fragilePool.cohort, '<24h');
  assert.equal(fragilePool.dexGroup, 'PumpSwap');
  assert.equal(fragilePool.paperFdvRatio, 200);
  assert.equal(fragilePool.turnover24h, 40);
  assert.equal(fragilePool.isSurvived25k, false);
  assert.equal(fragilePool.fragilityGrade, 'Paper Illusion');

  const drainedPool = computePoolFragility(
    {
      address: 'PoolDrained222',
      name: 'RUG / SOL',
      dexId: 'pumpswap',
      reserveUsd: 0,
      fdvUsd: 150_000,
      volume24hUsd: 1_200_000,
      buys24h: 100,
      sells24h: 200,
      createdAt: '2026-12-02T02:00:00Z',
    },
    NOW_MS
  );

  assert.equal(drainedPool.isDrained, true);
  assert.equal(drainedPool.fragilityGrade, 'Drained');
});

test('buildLiquidityStudy aggregates cohorts, DEX venues, and dynamic 3-paragraph editorial', () => {
  const sample = [
    {
      address: 'RaySolUsdc',
      name: 'SOL / USDC',
      dexId: 'raydium',
      reserveUsd: 12_000_000,
      fdvUsd: 60_000_000,
      volume24hUsd: 48_000_000,
      buys24h: 5200,
      sells24h: 4800,
      createdAt: '2026-05-01T00:00:00Z',
    },
    {
      address: 'NewMemePool',
      name: 'ALPHA / SOL',
      dexId: 'pumpswap',
      reserveUsd: 8_000,
      fdvUsd: 800_000,
      volume24hUsd: 350_000,
      buys24h: 310,
      sells24h: 290,
      createdAt: '2026-12-02T08:00:00Z',
    },
  ];

  const study = buildLiquidityStudy(sample, NOW_MS);
  assert.equal(study.sampledPoolCount, 2);
  assert.equal(study.survived25kCount, 1);
  assert.equal(study.editorialParagraphs.length, 3);
  assert.ok(study.editorialParagraphs[0].includes('$48.35M'));

  const mature = study.cohorts.find((c) => c.cohort === '>30d');
  assert.equal(mature.survivalRate25kPct, 100);
});

test('classifySolanaSector and computeNarrativeRotation assign RRG quadrants and filter pegged stables', () => {
  assert.equal(classifySolanaSector({ id: 'tether', symbol: 'usdt', name: 'Tether' }), null);
  assert.equal(
    classifySolanaSector({ id: 'jupiter-exchange-solana', symbol: 'jup', name: 'Jupiter' }),
    'DEX & Perps'
  );
  assert.equal(
    classifySolanaSector({ id: 'jito-staked-sol', symbol: 'jitosol', name: 'Jito Staked SOL' }),
    'LST & Staking'
  );
  assert.equal(
    classifySolanaSector({ id: 'render-token', symbol: 'render', name: 'Render' }),
    'AI & DePIN'
  );

  const coins = [
    {
      id: 'tether',
      symbol: 'usdt',
      name: 'Tether',
      current_price: 1.0,
      market_cap: 100_000_000_000,
      total_volume: 20_000_000_000,
      price_change_percentage_24h: 0.01,
      price_change_percentage_7d_in_currency: 0.01,
    },
    {
      id: 'solana',
      symbol: 'sol',
      name: 'Solana',
      current_price: 185,
      market_cap: 90_000_000_000,
      total_volume: 4_500_000_000,
      price_change_percentage_24h: 2.0,
      price_change_percentage_7d_in_currency: 5.0,
    },
    {
      id: 'jupiter-exchange-solana',
      symbol: 'jup',
      name: 'Jupiter',
      current_price: 1.15,
      market_cap: 1_500_000_000,
      total_volume: 450_000_000, // 30% turnover -> high volume acceleration
      price_change_percentage_24h: 9.5,
      price_change_percentage_7d_in_currency: 18.0, // +13% vs SOL -> Leading
    },
    {
      id: 'dogwifcoin',
      symbol: 'wif',
      name: 'dogwifhat',
      current_price: 1.9,
      market_cap: 1_900_000_000,
      total_volume: 19_000_000, // 1% turnover -> negative volume acceleration
      price_change_percentage_24h: -4.0,
      price_change_percentage_7d_in_currency: -6.0, // -11% vs SOL -> Lagging
    },
  ];

  const rot = computeNarrativeRotation(coins);
  assert.equal(rot.tokens.length, 3); // USDT excluded from alpha scatter
  assert.equal(rot.stablecoinMcapUsd, 100_000_000_000);

  const jup = rot.tokens.find((t) => t.symbol === 'JUP');
  const wif = rot.tokens.find((t) => t.symbol === 'WIF');
  assert.equal(jup.quadrant, 'Leading');
  assert.equal(wif.quadrant, 'Lagging');
});

test('computeSolanaThroughput calculates non-vote TPS, slot time, and epoch progress', () => {
  const stats = computeSolanaThroughput(
    [
      { numTransactions: 90_000, numNonVoteTransactions: 72_000, numSlots: 150, samplePeriodSecs: 60, slot: 400_150 },
      { numTransactions: 84_000, numNonVoteTransactions: 66_000, numSlots: 150, samplePeriodSecs: 60, slot: 400_000 },
    ],
    { epoch: 1103, slotIndex: 108_000, slotsInEpoch: 432_000, absoluteSlot: 400_155 }
  );

  assert.equal(stats.totalTps, 1450);
  assert.equal(stats.nonVoteTps, 1150);
  assert.equal(stats.voteTps, 300);
  assert.equal(stats.avgSlotTimeMs, 400);
  assert.equal(stats.epochProgressPct, 25);
});

test('buildEmbedUrl, buildEmbedSnippet, and generateXThread produce valid shareable outputs with CoinGecko attribution', () => {
  const url = buildEmbedUrl('https://dicdoker-rgb.github.io/solpulse-atlas/', {
    view: 'pool',
    poolAddress: 'Fe7bpDYCs74GqiCUF14HwgUMToPKV1d9mDYVX5BTohFr',
  });
  assert.equal(
    url,
    'https://dicdoker-rgb.github.io/solpulse-atlas/?embed=1&pool=Fe7bpDYCs74GqiCUF14HwgUMToPKV1d9mDYVX5BTohFr'
  );

  const rotSnippet = buildEmbedSnippet('https://dicdoker-rgb.github.io/solpulse-atlas/', {
    view: 'rotation',
  });
  assert.ok(rotSnippet.includes('?embed=1&view=rotation'));
  assert.ok(rotSnippet.includes('<iframe'));

  const study = buildLiquidityStudy(
    [
      {
        address: 'RaySolUsdc',
        name: 'SOL / USDC',
        dexId: 'raydium',
        reserveUsd: 10_000_000,
        fdvUsd: 50_000_000,
        volume24hUsd: 30_000_000,
        buys24h: 100,
        sells24h: 100,
        createdAt: '2026-05-01T00:00:00Z',
      },
    ],
    NOW_MS
  );
  const rotation = computeNarrativeRotation([
    {
      id: 'solana',
      symbol: 'sol',
      name: 'Solana',
      current_price: 180,
      market_cap: 85e9,
      total_volume: 3e9,
      price_change_percentage_24h: 1.5,
      price_change_percentage_7d_in_currency: 4.2,
    },
  ]);
  const solanaStats = computeSolanaThroughput(
    [{ numTransactions: 75000, numNonVoteTransactions: 75000, numSlots: 150, samplePeriodSecs: 60 }],
    { epoch: 1103, slotIndex: 1000, slotsInEpoch: 432000, absoluteSlot: 476500000 }
  );

  const thread = generateXThread({
    study,
    rotation,
    solanaStats,
    featuredPool: study.pools[0],
  });
  assert.equal(thread.length, 5);
  assert.ok(thread[4].includes('Data powered by CoinGecko'));
});
