import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getMerchandiseFn, getCoinsBalanceFn } from "@/lib/rewards.functions";
import { Coins, Package, ShoppingBag, ArrowRight, ShieldCheck, Ticket } from "lucide-react";
import { motion } from "framer-motion";

export const Route = createFileRoute("/rewards")({
  head: () => ({
    meta: [
      { title: "Rewards & Merchandise — rescuenear.me" },
      { name: "description", content: "Redeem your RescueCoins for exclusive animal welfare merchandise." },
    ],
  }),
  component: RewardsPage,
});

function RewardsPage() {
  const { data: balance = 0 } = useQuery({ queryKey: ["coins-balance"], queryFn: () => getCoinsBalanceFn() });
  const { data: merch = [], isLoading } = useQuery({ queryKey: ["merchandise"], queryFn: () => getMerchandiseFn() });

  return (
    <div className="space-y-10 pb-20">
      <section className="relative -mx-4 sm:-mx-6 px-4 sm:px-6 pt-8 pb-10 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[300px] glow-primary pointer-events-none" aria-hidden />
        <div className="relative max-w-4xl">
          <div className="eyebrow flex items-center gap-2">
            <Ticket className="w-3 h-3 text-primary" />
            Incentive System
          </div>
          <h1 className="mt-4 font-semibold tracking-tight text-5xl sm:text-7xl leading-none">
            Your Rewards<span className="text-primary">.</span>
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            Earn RescueCoins by reporting abuse and reviewing cases. Redeem them for gear that supports our mission.
          </p>
          
          <div className="mt-8 flex items-center gap-6">
            <div className="bg-card border border-primary/40 p-4 rounded-xl flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Coins className="text-primary w-6 h-6" />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Balance</div>
                <div className="text-3xl font-bold tabular-nums">
                  {typeof balance === 'number' ? balance : balance.balance}
                </div>
              </div>
            </div>
            
            <div className="hidden sm:block">
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">How to earn</div>
              <ul className="text-sm space-y-1">
                <li className="flex items-center gap-2"><ShieldCheck className="w-3 h-3 text-success" /> Verified Abuse Report: 100 RC</li>
                <li className="flex items-center gap-2"><ShieldCheck className="w-3 h-3 text-success" /> Case Peer Review: 20 RC</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between mb-6">
          <div>
            <div className="eyebrow">Redeem</div>
            <h2 className="text-2xl font-semibold mt-1">Merchandise Store</h2>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(i => <div key={i} className="h-64 rounded-xl border border-border skeleton" />)}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {merch.map((item: any) => (
              <motion.div
                key={item.id}
                whileHover={{ y: -4 }}
                className="group relative bg-card border border-border rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-muted relative overflow-hidden">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground/20">
                      <Package className="w-16 h-16" />
                    </div>
                  )}
                  <div className="absolute top-3 right-3 bg-background/90 backdrop-blur border border-border px-2 py-1 rounded text-xs font-mono font-bold flex items-center gap-1.5">
                    <Coins className="w-3 h-3 text-primary" />
                    {item.cost_in_coins}
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="text-lg font-semibold">{item.name}</h3>
                  <p className="text-sm text-muted-foreground mt-1 flex-1">{item.description}</p>
                  <button className="mt-4 w-full bg-secondary hover:bg-primary hover:text-primary-foreground text-foreground py-2 text-xs font-mono uppercase tracking-widest transition-colors flex items-center justify-center gap-2">
                    Redeem Now <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
