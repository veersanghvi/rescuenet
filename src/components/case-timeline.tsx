import { formatDistanceToNow } from "date-fns";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";

type Update = {
  id: string;
  message: string;
  new_status: string | null;
  author_name: string | null;
  created_at: string;
};

export function CaseTimeline({ updates }: { updates: Update[] }) {
  if (updates.length === 0) {
    return (
      <div className="text-sm text-muted-foreground py-6 text-center border border-dashed border-border rounded-lg">
        No updates yet. Volunteers will post progress here.
      </div>
    );
  }
  return (
    <ol className="relative border-l-2 border-border pl-5 space-y-5">
      {updates.map((u) => {
        const Icon =
          u.new_status === "rescued" || u.new_status === "closed"
            ? CheckCircle2
            : u.new_status === "in_progress" || u.new_status === "assigned"
              ? Loader2
              : Clock;
        return (
          <li key={u.id} className="relative">
            <span className="absolute -left-[29px] top-1 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
              <Icon className="h-3.5 w-3.5" />
            </span>
            {u.new_status && (
              <div className="text-[10px] font-bold uppercase tracking-wider text-primary mb-1">
                → {u.new_status.replace("_", " ")}
              </div>
            )}
            <p className="text-sm text-foreground">{u.message}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {u.author_name || "Volunteer"} ·{" "}
              {formatDistanceToNow(new Date(u.created_at), { addSuffix: true })}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
