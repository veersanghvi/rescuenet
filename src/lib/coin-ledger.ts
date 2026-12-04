export type LedgerPayload = {
  prevHash: string;
  hash: string;
  meta?: Record<string, string>;
};

export type LedgerTx = {
  id: string;
  amount: number;
  type: string;
  reference_id: string | null;
  signature: string | null;
  created_at: string;
};

export const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function computeBlockHash(params: {
  prevHash: string;
  type: string;
  amount: number;
  referenceId: string | null;
  actorKey: string;
}): Promise<string> {
  const canonical = `${params.prevHash}|${params.type}|${params.amount}|${params.referenceId ?? ""}|${params.actorKey}`;
  return sha256Hex(canonical);
}

export function parseLedgerSignature(sig: string | null): LedgerPayload | null {
  if (!sig) return null;
  try {
    const parsed = JSON.parse(sig) as Partial<LedgerPayload>;
    if (typeof parsed.prevHash === "string" && typeof parsed.hash === "string") {
      return {
        prevHash: parsed.prevHash,
        hash: parsed.hash,
        meta: parsed.meta,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function computeCoinBalance(txs: Array<{ amount: number | string; type: string }>): number {
  const total = txs.reduce((sum, row) => {
    const amt = Number(row.amount) || 0;
    return row.type === "spend_merch" ? sum - Math.abs(amt) : sum + amt;
  }, 0);
  return Math.max(0, total);
}

export async function verifyLedgerChain(
  txsAscending: Array<LedgerTx & { user_id?: string | null; reporter_session_id?: string | null }>,
): Promise<{
  total: number;
  signedCount: number;
  valid: boolean;
  brokenAtId: string | null;
  latestHash: string;
}> {
  let expectedPrev = GENESIS_HASH;
  let signedCount = 0;

  for (const tx of txsAscending) {
    const parsed = parseLedgerSignature(tx.signature);
    if (!parsed) continue;
    signedCount += 1;

    if (parsed.prevHash !== expectedPrev) {
      return {
        total: txsAscending.length,
        signedCount,
        valid: false,
        brokenAtId: tx.id,
        latestHash: expectedPrev,
      };
    }

    const actorKey = tx.user_id || tx.reporter_session_id || "anonymous";
    const recomputed = await computeBlockHash({
      prevHash: parsed.prevHash,
      type: tx.type,
      amount: Number(tx.amount),
      referenceId: tx.reference_id,
      actorKey,
    });

    if (recomputed !== parsed.hash) {
      return {
        total: txsAscending.length,
        signedCount,
        valid: false,
        brokenAtId: tx.id,
        latestHash: expectedPrev,
      };
    }

    expectedPrev = parsed.hash;
  }

  return {
    total: txsAscending.length,
    signedCount,
    valid: true,
    brokenAtId: null,
    latestHash: expectedPrev,
  };
}
