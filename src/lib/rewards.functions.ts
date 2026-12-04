import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  GENESIS_HASH,
  computeBlockHash,
  computeCoinBalance,
  parseLedgerSignature,
  verifyLedgerChain,
} from "./coin-ledger";

const BalanceInput = z
  .object({
    sessionId: z.string().max(128).optional(),
  })
  .optional();

const RedeemInput = z.object({
  merchId: z.string().uuid(),
  sessionId: z.string().max(128).optional(),
  recipientName: z.string().trim().min(2, "Enter your name").max(120),
  contact: z.string().trim().min(5, "Enter phone or email for delivery").max(160),
  address: z.string().trim().min(5, "Enter delivery address").max(300),
});

async function getAuthenticatedUserId(): Promise<string | null> {
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    const req = getRequest();
    const authHeader = req?.headers?.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return null;
    const token = authHeader.slice(7).trim();
    if (!token || token.split(".").length !== 3) return null;
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return null;
    const { createClient } = await import("@supabase/supabase-js");
    const sb = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await sb.auth.getClaims(token);
    return data?.claims?.sub ?? null;
  } catch {
    return null;
  }
}

export const getMerchandiseFn = createServerFn({ method: "GET" }).handler(async () => {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("merchandise")
      .select("*")
      .order("cost_in_coins", { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase
    .from("merchandise")
    .select("*")
    .order("cost_in_coins", { ascending: true });
  if (error) throw error;
  return data ?? [];
});

export const getCoinsBalanceFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => BalanceInput.parse(d))
  .handler(async ({ data }) => {
    const sessionId = data?.sessionId?.trim() || null;
    const userId = await getAuthenticatedUserId();

    if (!userId && !sessionId) {
      return { balance: 0, transactions: [], pendingReports: 0 };
    }

    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { balance: 0, transactions: [], pendingReports: 0 };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let txQuery = supabaseAdmin
      .from("rescue_coin_transactions")
      .select("id, amount, type, created_at, reference_id")
      .order("created_at", { ascending: false })
      .limit(25);

    if (userId && sessionId) {
      txQuery = txQuery.or(`user_id.eq.${userId},reporter_session_id.eq.${sessionId}`);
    } else if (userId) {
      txQuery = txQuery.eq("user_id", userId);
    } else if (sessionId) {
      txQuery = txQuery.eq("reporter_session_id", sessionId);
    }

    const [{ data: txs, error: txErr }, pendingRes] = await Promise.all([
      txQuery,
      sessionId
        ? supabaseAdmin
            .from("abuse_reports")
            .select("id", { count: "exact", head: true })
            .eq("reporter_session_id", sessionId)
            .in("status", ["reported", "under_review"])
        : Promise.resolve({ count: 0 }),
    ]);

    if (txErr) throw txErr;

    const balance = computeCoinBalance(txs ?? []);

    return {
      balance,
      transactions: txs ?? [],
      pendingReports: pendingRes.count ?? 0,
    };
  });

export const redeemMerchFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => RedeemInput.parse(d))
  .handler(async ({ data }) => {
    const sessionId = data.sessionId?.trim() || null;
    const userId = await getAuthenticatedUserId();

    if (!userId && !sessionId) {
      return { ok: false, error: "Submit a verified report or sign in first to earn RescueCoins." };
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { ok: false, error: "Rewards redemption requires server configuration." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: item, error: itemErr } = await supabaseAdmin
      .from("merchandise")
      .select("*")
      .eq("id", data.merchId)
      .maybeSingle();

    if (itemErr || !item) return { ok: false, error: "Item not found." };
    if (item.stock <= 0) return { ok: false, error: "This item is currently out of stock." };

    let txQuery = supabaseAdmin
      .from("rescue_coin_transactions")
      .select("id, amount, type, signature, created_at")
      .order("created_at", { ascending: true });
    if (userId && sessionId) {
      txQuery = txQuery.or(`user_id.eq.${userId},reporter_session_id.eq.${sessionId}`);
    } else if (userId) {
      txQuery = txQuery.eq("user_id", userId);
    } else if (sessionId) {
      txQuery = txQuery.eq("reporter_session_id", sessionId);
    }

    const { data: txs, error: txErr } = await txQuery;
    if (txErr) return { ok: false, error: txErr.message };

    const balance = computeCoinBalance(txs ?? []);

    if (balance < item.cost_in_coins) {
      return {
        ok: false,
        error: `Need ${item.cost_in_coins} RC (you currently have ${balance} RC).`,
      };
    }

    const { error: stockErr } = await supabaseAdmin
      .from("merchandise")
      .update({ stock: item.stock - 1 })
      .eq("id", item.id)
      .gt("stock", 0);

    if (stockErr) return { ok: false, error: "Could not reserve stock. Please try again." };

    let prevHash = GENESIS_HASH;
    for (const row of txs ?? []) {
      const sig = parseLedgerSignature(row.signature);
      if (sig) prevHash = sig.hash;
    }
    const actorKey = userId || sessionId || "anonymous";
    const blockHash = await computeBlockHash({
      prevHash,
      type: "spend_merch",
      amount: item.cost_in_coins,
      referenceId: item.id,
      actorKey,
    });

    const { error: insertErr } = await supabaseAdmin.from("rescue_coin_transactions").insert({
      amount: item.cost_in_coins,
      type: "spend_merch",
      user_id: userId,
      reporter_session_id: sessionId,
      reference_id: item.id,
      signature: JSON.stringify({
        prevHash,
        hash: blockHash,
        meta: {
          item: item.name,
          recipient: data.recipientName,
          contact: data.contact,
          address: data.address,
        },
      }),
    });

    if (insertErr) {
      // Best-effort stock rollback
      await supabaseAdmin.from("merchandise").update({ stock: item.stock }).eq("id", item.id);
      return { ok: false, error: insertErr.message };
    }

    return {
      ok: true,
      message: `Redeemed ${item.name}! Our team will contact ${data.contact} to ship it.`,
      newBalance: Math.max(0, balance - item.cost_in_coins),
    };
  });

export const verifyCoinLedgerFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => BalanceInput.parse(d))
  .handler(async ({ data }) => {
    const sessionId = data?.sessionId?.trim() || null;
    const userId = await getAuthenticatedUserId();
    if (!userId && !sessionId) {
      return { total: 0, signedCount: 0, valid: true, brokenAtId: null, latestHash: GENESIS_HASH };
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { total: 0, signedCount: 0, valid: true, brokenAtId: null, latestHash: GENESIS_HASH };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let txQuery = supabaseAdmin
      .from("rescue_coin_transactions")
      .select("id, amount, type, reference_id, signature, created_at, user_id, reporter_session_id")
      .order("created_at", { ascending: true });
    if (userId && sessionId) {
      txQuery = txQuery.or(`user_id.eq.${userId},reporter_session_id.eq.${sessionId}`);
    } else if (userId) {
      txQuery = txQuery.eq("user_id", userId);
    } else if (sessionId) {
      txQuery = txQuery.eq("reporter_session_id", sessionId);
    }
    const { data: txs, error } = await txQuery;
    if (error) throw error;
    return verifyLedgerChain(txs ?? []);
  });
