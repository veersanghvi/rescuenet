import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type AnalyticsCase = {
  id: string;
  species: string;
  status: string;
  priority: string;
  created_at: string;
};

export function OpsAnalytics({ cases }: { cases: AnalyticsCase[] }) {
  const { byStatus, bySpecies, resolutionRate, criticalShare } = useMemo(() => {
    const statusCounts = new Map<string, number>();
    const speciesCounts = new Map<string, number>();
    let resolved = 0;
    let critical = 0;

    for (const c of cases) {
      const st = c.status.replace("_", " ");
      statusCounts.set(st, (statusCounts.get(st) ?? 0) + 1);
      speciesCounts.set(c.species, (speciesCounts.get(c.species) ?? 0) + 1);
      if (c.status === "rescued" || c.status === "closed") resolved += 1;
      if (c.priority === "critical" || c.priority === "high") critical += 1;
    }

    const total = cases.length || 1;
    return {
      byStatus: [...statusCounts.entries()].map(([name, count]) => ({ name, count })),
      bySpecies: [...speciesCounts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      resolutionRate: Math.round((resolved / total) * 100),
      criticalShare: Math.round((critical / total) * 100),
    };
  }, [cases]);

  if (cases.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
        No case data available yet to plot analytics.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Resolution Rate
          </div>
          <div className="mt-1 text-3xl font-semibold tabular-nums text-success">
            {resolutionRate}%
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">Rescued or closed cases</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            High / Critical Share
          </div>
          <div className="mt-1 text-3xl font-semibold tabular-nums text-primary">
            {criticalShare}%
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">Urgent trauma or life-risk</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Species Covered
          </div>
          <div className="mt-1 text-3xl font-semibold tabular-nums">{bySpecies.length}</div>
          <div className="text-xs text-muted-foreground mt-0.5">Distinct animal categories</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-sm font-semibold mb-4">Cases by Status</div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStatus}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-card)",
                    borderColor: "var(--color-border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-sm font-semibold mb-4">Cases by Species</div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySpecies}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-card)",
                    borderColor: "var(--color-border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
