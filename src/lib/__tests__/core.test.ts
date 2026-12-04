import { describe, expect, it } from "vitest";
import { haversineKm } from "../location-context";
import { FIRST_AID, SPECIES } from "../rescue-data";
import { isOpenNow } from "../ngo-hours";
import {
  GENESIS_HASH,
  computeBlockHash,
  computeCoinBalance,
  verifyLedgerChain,
} from "../coin-ledger";
import { analyzeAbuseRuleBased, ruleBasedTriage } from "../rule-triage";

describe("haversineKm", () => {
  it("returns 0 for identical coordinates", () => {
    expect(haversineKm({ lat: 19.076, lng: 72.8777 }, { lat: 19.076, lng: 72.8777 })).toBe(0);
  });

  it("computes approximate Mumbai to Pune distance (~118–125 km)", () => {
    const d = haversineKm({ lat: 19.076, lng: 72.8777 }, { lat: 18.5204, lng: 73.8567 });
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(135);
  });
});

describe("FIRST_AID completeness", () => {
  it("provides a complete first-aid guide for every species in SPECIES", () => {
    for (const sp of SPECIES) {
      const guide = FIRST_AID.find((g) => g.species === sp);
      expect(guide, `Missing guide for ${sp}`).toBeDefined();
      expect(guide!.urgent.length).toBeGreaterThan(0);
      expect(guide!.avoid.length).toBeGreaterThan(0);
      expect(guide!.supplies.length).toBeGreaterThan(0);
      expect(guide!.emergency.length).toBeGreaterThan(0);
    }
  });
});

describe("isOpenNow", () => {
  it("handles 24/7 schedules", () => {
    expect(isOpenNow("24/7 Emergency", 3)).toBe(true);
    expect(isOpenNow("Open 24 hours", 23)).toBe(true);
  });

  it("evaluates standard daytime hours", () => {
    expect(isOpenNow("9am - 6pm", 14)).toBe(true);
    expect(isOpenNow("9am - 6pm", 20)).toBe(false);
    expect(isOpenNow("9am - 6pm", 8)).toBe(false);
  });

  it("returns null for unparseable or missing hours", () => {
    expect(isOpenNow(null, 12)).toBeNull();
    expect(isOpenNow("By appointment", 12)).toBeNull();
  });
});

describe("RescueCoin ledger & balance", () => {
  it("computes non-negative balance from earn and spend transactions", () => {
    expect(
      computeCoinBalance([
        { amount: 100, type: "earn_report" },
        { amount: 20, type: "earn_review" },
        { amount: 50, type: "spend_merch" },
      ]),
    ).toBe(70);

    expect(computeCoinBalance([{ amount: 100, type: "spend_merch" }])).toBe(0);
  });

  it("verifies a valid hash-chained ledger and detects tampering", async () => {
    const h1 = await computeBlockHash({
      prevHash: GENESIS_HASH,
      type: "spend_merch",
      amount: 100,
      referenceId: "item-1",
      actorKey: "user-1",
    });
    const h2 = await computeBlockHash({
      prevHash: h1,
      type: "spend_merch",
      amount: 50,
      referenceId: "item-2",
      actorKey: "user-1",
    });

    const validChain = [
      {
        id: "tx-1",
        amount: 100,
        type: "spend_merch",
        reference_id: "item-1",
        user_id: "user-1",
        created_at: "2026-12-01T00:00:00Z",
        signature: JSON.stringify({ prevHash: GENESIS_HASH, hash: h1 }),
      },
      {
        id: "tx-2",
        amount: 50,
        type: "spend_merch",
        reference_id: "item-2",
        user_id: "user-1",
        created_at: "2026-12-02T00:00:00Z",
        signature: JSON.stringify({ prevHash: h1, hash: h2 }),
      },
    ];

    const ok = await verifyLedgerChain(validChain);
    expect(ok.valid).toBe(true);
    expect(ok.signedCount).toBe(2);
    expect(ok.latestHash).toBe(h2);

    const tampered = [{ ...validChain[0], amount: 999 }, validChain[1]];
    const bad = await verifyLedgerChain(tampered);
    expect(bad.valid).toBe(false);
    expect(bad.brokenAtId).toBe("tx-1");
  });
});

describe("Zero-cost rule-based triage & abuse scorer", () => {
  it("classifies critical trauma and species from description notes", () => {
    const res = ruleBasedTriage("Stray dog hit by car and bleeding heavily near gate");
    expect(res.species).toBe("Dog");
    expect(res.severity).toBe("critical");
    expect(res.engine).toBe("rule-based");
    expect(res.suggested_actions.length).toBeGreaterThan(0);
  });

  it("classifies bird kite-string entanglement as high urgency", () => {
    const res = ruleBasedTriage("Pigeon entangled in kite string on terrace");
    expect(res.species).toBe("Bird");
    expect(res.severity).toBe("high");
  });

  it("scores abuse indicators deterministically", () => {
    const res = analyzeAbuseRuleBased(
      "Neighbor is beating and chaining a dog every day with no food or water",
      true,
    );
    expect(res.is_abuse_likely).toBe(true);
    expect(res.severity).toBe("critical");
    expect(res.indicators.length).toBeGreaterThanOrEqual(3);
    expect(res.ai_confidence).toBeGreaterThanOrEqual(0.75);
  });
});
