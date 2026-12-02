import { computeSolanaThroughput, safeNum } from './insights.js';

export const DEFAULT_SOLANA_RPC = 'https://solana-rpc.publicnode.com';

const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const WSOL_MINT = 'So11111111111111111111111111111111111111112';

async function rpcFetch(rpcUrl, body, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Solana RPC HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Queries live Solana Mainnet throughput & epoch progress via CORS-friendly public RPC.
 */
export async function fetchSolanaNetworkPulse(rpcUrl = DEFAULT_SOLANA_RPC) {
  const payload = [
    { jsonrpc: '2.0', id: 1, method: 'getRecentPerformanceSamples', params: [6] },
    { jsonrpc: '2.0', id: 2, method: 'getEpochInfo', params: [] },
  ];

  const batch = await rpcFetch(rpcUrl, payload);
  const samplesMsg = Array.isArray(batch) ? batch.find((m) => m.id === 1) : null;
  const epochMsg = Array.isArray(batch) ? batch.find((m) => m.id === 2) : null;

  const stats = computeSolanaThroughput(samplesMsg?.result || [], epochMsg?.result || null);
  return {
    ...stats,
    rpcEndpoint: rpcUrl,
    fetchedAt: new Date().toISOString(),
    live: true,
  };
}

/**
 * Inspects a Solana SPL / Token-2022 mint on-chain (`jsonParsed`) to surface
 * Mint Authority, Freeze Authority, Decimals, and Normalized Supply alongside pool fragility.
 */
export async function fetchSolanaMintAudit(mintAddress, rpcUrl = DEFAULT_SOLANA_RPC) {
  if (!mintAddress || mintAddress === WSOL_MINT) {
    return {
      mintAddress: WSOL_MINT,
      isNativeWrappedSol: true,
      programLabel: 'Wrapped SOL (Native)',
      decimals: 9,
      uiSupply: null,
      mintAuthorityRevoked: true,
      freezeAuthorityRevoked: true,
      mintAuthority: null,
      freezeAuthority: null,
    };
  }

  const res = await rpcFetch(rpcUrl, {
    jsonrpc: '2.0',
    id: 1,
    method: 'getAccountInfo',
    params: [mintAddress, { encoding: 'jsonParsed' }],
  });

  const val = res?.result?.value;
  if (!val) {
    return null;
  }

  const owner = val.owner || '';
  const info = val.data?.parsed?.info || {};
  const decimals = safeNum(info.decimals, 6);
  const rawSupply = safeNum(info.supply, 0);
  const uiSupply = decimals >= 0 ? rawSupply / Math.pow(10, decimals) : rawSupply;

  let programLabel = 'SPL Account';
  if (owner === TOKEN_PROGRAM_ID) programLabel = 'SPL Token';
  else if (owner === TOKEN_2022_PROGRAM_ID) programLabel = 'Token-2022';

  return {
    mintAddress,
    isNativeWrappedSol: false,
    programLabel,
    decimals,
    uiSupply,
    mintAuthority: info.mintAuthority || null,
    freezeAuthority: info.freezeAuthority || null,
    mintAuthorityRevoked: !info.mintAuthority,
    freezeAuthorityRevoked: !info.freezeAuthority,
  };
}
