import { PageHeader } from "@/components/page-header";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  getMerchandiseFn,
  getCoinsBalanceFn,
  redeemMerchFn,
  verifyCoinLedgerFn,
} from "@/lib/rewards.functions";
import { getReportSessionId } from "@/lib/recent-tokens";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import {
  Coins,
  Package,
  ArrowRight,
  ShieldCheck,
  Ticket,
  Loader2,
  Clock,
  CheckCircle2,
} from "lucide-react";

export const Route = createFileRoute("/rewards")({
  head: () => ({
    meta: [
      { title: "Rewards & Merchandise — rescuenear.me" },
      {
        name: "description",
        content:
          "Earn RescueCoins for verified animal abuse reports and redeem them for merchandise.",
      },
    ],
  }),
  component: RewardsPage,
});

type MerchItem = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  cost_in_coins: number;
  stock: number;
};

type CoinTx = {
  id: string;
  amount: number;
  type: string;
  created_at: string;
};

function RewardsPage() {
  const qc = useQueryClient();
  const [sessionId, setSessionId] = useState<string>("");
  const [selectedItem, setSelectedItem] = useState<MerchItem | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  const getBalance = useServerFn(getCoinsBalanceFn);
  const getMerch = useServerFn(getMerchandiseFn);
  const redeemMerch = useServerFn(redeemMerchFn);
  const verifyLedger = useServerFn(verifyCoinLedgerFn);
  const [ledgerCheck, setLedgerCheck] = useState<{
    valid: boolean;
    signedCount: number;
    total: number;
    latestHash: string;
  } | null>(null);
  const [verifyingLedger, setVerifyingLedger] = useState(false);

  useEffect(() => {
    setSessionId(getReportSessionId());
  }, []);

  const { data: wallet, isLoading: walletLoading } = useQuery({
    queryKey: ["coins-balance", sessionId],
    queryFn: () => getBalance({ data: { sessionId: sessionId || undefined } }),
  });

  const {
    data: merch = [],
    isLoading: merchLoading,
    error: merchError,
  } = useQuery({
    queryKey: ["merchandise"],
    queryFn: () => getMerch(),
  });

  const balance = wallet?.balance ?? 0;
  const transactions = wallet?.transactions ?? [];
  const pendingReports = wallet?.pendingReports ?? 0;

  const handleRedeem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedItem || redeeming) return;
    const fd = new FormData(e.currentTarget);
    setRedeeming(true);
    try {
      const res = await redeemMerch({
        data: {
          merchId: selectedItem.id,
          sessionId: sessionId || undefined,
          recipientName: String(fd.get("recipientName") || ""),
          contact: String(fd.get("contact") || ""),
          address: String(fd.get("address") || ""),
        },
      });
      if (!res.ok) {
        toast.error(res.error || "Could not redeem item");
        return;
      }
      toast.success(res.message);
      setSelectedItem(null);
      qc.invalidateQueries({ queryKey: ["coins-balance"] });
      qc.invalidateQueries({ queryKey: ["merchandise"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Redemption failed");
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="space-y-10 pb-16">
      <section>
        <PageHeader
          eyebrow={
            <>
              <Ticket className="w-3.5 h-3.5 text-primary" /> Rewards
            </>
          }
          title="RescueCoin Wallet"
          description="Earn RescueCoins when volunteers verify your abuse reports or when you review reports. Redeem coins for mission gear."
          actions={
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 h-10 text-xs font-semibold hover:brightness-110"
            >
              File a Report <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        />

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="bg-card border border-primary/40 p-5 rounded-xl flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Coins className="text-primary w-6 h-6" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                Available Balance
              </div>
              <div className="text-3xl font-bold tabular-nums mt-0.5">
                {walletLoading ? (
                  <span className="inline-block skeleton h-8 w-16" />
                ) : (
                  `${balance} RC`
                )}
              </div>
              {pendingReports > 0 && (
                <div className="text-xs text-warning mt-1 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {pendingReports} report
                  {pendingReports > 1 ? "s" : ""} pending review
                </div>
              )}
            </div>
          </div>

          <div className="bg-card border border-border p-5 rounded-xl sm:col-span-1 lg:col-span-2 flex flex-col justify-center">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
              How to earn RescueCoins
            </div>
            <div className="grid sm:grid-cols-2 gap-2 text-sm">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-success shrink-0" />
                <span>
                  Verified Abuse Report: <strong>100 RC</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-success shrink-0" />
                <span>
                  Volunteer Case Review: <strong>10–20 RC</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5">
          <div className="eyebrow">Redeem</div>
          <h2 className="text-2xl font-semibold mt-1">Merchandise Store</h2>
        </div>

        {merchLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded-xl border border-border skeleton" />
            ))}
          </div>
        ) : merchError ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Unable to load merchandise right now. Please try again later.
          </div>
        ) : merch.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No merchandise is currently listed. Check back soon!
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {merch.map((item: MerchItem) => {
              const outOfStock = item.stock <= 0;
              const canAfford = balance >= item.cost_in_coins;
              return (
                <div
                  key={item.id}
                  className="group bg-card border border-border rounded-xl overflow-hidden flex flex-col hover:border-primary/40 transition-colors"
                >
                  <div className="aspect-[4/3] bg-muted relative overflow-hidden">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                        <Package className="w-14 h-14" />
                      </div>
                    )}
                    <div className="absolute top-3 right-3 bg-background/90 backdrop-blur border border-border px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-primary" />
                      {item.cost_in_coins} RC
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold">{item.name}</h3>
                      <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                        {outOfStock ? "Out of stock" : `${item.stock} left`}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1.5 flex-1">
                      {item.description}
                    </p>
                    <button
                      type="button"
                      disabled={outOfStock || !canAfford}
                      onClick={() => setSelectedItem(item)}
                      className={`mt-4 w-full h-10 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                        outOfStock || !canAfford
                          ? "bg-secondary text-muted-foreground cursor-not-allowed"
                          : "bg-primary text-primary-foreground hover:brightness-110"
                      }`}
                    >
                      {outOfStock ? (
                        "Out of Stock"
                      ) : !canAfford ? (
                        `Need ${item.cost_in_coins - balance} more RC`
                      ) : (
                        <>
                          Redeem Now <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {transactions.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
            <div>
              <div className="eyebrow">Cryptographic Ledger</div>
              <h2 className="text-xl font-semibold mt-1">Recent Activity</h2>
            </div>
            <button
              type="button"
              disabled={verifyingLedger}
              onClick={async () => {
                setVerifyingLedger(true);
                try {
                  const res = await verifyLedger({ data: { sessionId: sessionId || undefined } });
                  setLedgerCheck(res);
                  if (res.valid)
                    toast.success(
                      `Ledger verified (${res.signedCount}/${res.total} signed blocks)`,
                    );
                  else toast.error("Ledger integrity check failed!");
                } finally {
                  setVerifyingLedger(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card hover:bg-secondary px-3 h-9 text-xs font-medium transition-colors"
            >
              {verifyingLedger ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
              )}
              Verify Hash Chain
            </button>
          </div>
          {ledgerCheck && (
            <div
              className={`mb-3 rounded-lg border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
                ledgerCheck.valid
                  ? "border-success/40 bg-success/10 text-success"
                  : "border-destructive/40 bg-destructive/10 text-destructive"
              }`}
            >
              <span className="font-medium">
                {ledgerCheck.valid
                  ? `Chain intact · ${ledgerCheck.signedCount} signed block(s) of ${ledgerCheck.total} total`
                  : "Chain mismatch detected!"}
              </span>
              <code className="font-mono text-[11px] opacity-80">
                head: {ledgerCheck.latestHash.slice(0, 16)}…
              </code>
            </div>
          )}
          <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
            {transactions.map((tx: CoinTx) => (
              <div key={tx.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3">
                  <CheckCircle2
                    className={`w-4 h-4 ${tx.type === "spend_merch" ? "text-warning" : "text-success"}`}
                  />
                  <div>
                    <div className="font-medium capitalize">{tx.type.replace("_", " ")}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(tx.created_at), { addSuffix: true })}
                    </div>
                  </div>
                </div>
                <div
                  className={`font-mono font-semibold ${tx.type === "spend_merch" ? "text-warning" : "text-success"}`}
                >
                  {tx.type === "spend_merch" ? `-${tx.amount}` : `+${tx.amount}`} RC
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <Dialog open={!!selectedItem} onOpenChange={(o) => !o && setSelectedItem(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Redeem {selectedItem?.name}</DialogTitle>
            <DialogDescription>
              Costs {selectedItem?.cost_in_coins} RC. Enter delivery contact details below.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRedeem} className="space-y-3 mt-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Full Name</span>
              <input
                name="recipientName"
                required
                className="w-full rounded-lg border border-border bg-background px-3 h-10 text-sm outline-none focus:border-primary/60"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Phone or Email</span>
              <input
                name="contact"
                required
                placeholder="+91 98… or email"
                className="w-full rounded-lg border border-border bg-background px-3 h-10 text-sm outline-none focus:border-primary/60"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Delivery Address</span>
              <textarea
                name="address"
                required
                rows={2}
                className="w-full rounded-lg border border-border bg-background p-3 text-sm outline-none focus:border-primary/60"
              />
            </label>
            <button
              type="submit"
              disabled={redeeming}
              className="w-full bg-primary text-primary-foreground h-10 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-60"
            >
              {redeeming ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {redeeming ? "Confirming…" : `Confirm (${selectedItem?.cost_in_coins} RC)`}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
