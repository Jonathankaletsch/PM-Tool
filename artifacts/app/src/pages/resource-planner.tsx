import { useGetResourceCapacity, useListUsers } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

function initials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
}

function CapacityBar({ pct, status }: { pct: number; status: string }) {
  const colors: Record<string, { bar: string; bg: string }> = {
    under: { bar: "bg-emerald-500", bg: "bg-emerald-500/10" },
    at: { bar: "bg-amber-500", bg: "bg-amber-500/10" },
    over: { bar: "bg-red-500", bg: "bg-red-500/10" },
  };
  const c = colors[status] ?? colors.under;
  const width = Math.min(pct, 100);

  return (
    <div className={`relative h-3 w-full rounded-full overflow-hidden ${c.bg}`}>
      <div
        className={`h-full rounded-full transition-all duration-700 ${c.bar}`}
        style={{ width: `${width}%` }}
      />
      {pct > 100 && (
        <div className="absolute right-0 top-0 h-full w-1 bg-red-600 animate-pulse rounded-r-full" />
      )}
    </div>
  );
}

const toISODate = (d: Date) => d.toISOString().slice(0, 10);

export default function ResourcePlanner() {
  const today = new Date();
  const startDate = toISODate(new Date(today.getFullYear(), today.getMonth(), 1));
  const endDate = toISODate(new Date(today.getFullYear(), today.getMonth() + 1, 0));
  const { data: capacity, isLoading } = useGetResourceCapacity({ startDate, endDate });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Resource Planner</h1>
        <div className="grid grid-cols-1 gap-4">
          {[1, 2, 3, 4, 5].map((k) => <Skeleton key={k} className="h-28 w-full" />)}
        </div>
      </div>
    );
  }

  const totalCapacity = capacity?.reduce((s, c) => s + c.capacityHours, 0) ?? 0;
  const totalAllocated = capacity?.reduce((s, c) => s + c.allocatedHours, 0) ?? 0;
  const overloaded = capacity?.filter((c) => c.status === "over").length ?? 0;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h1 className="text-3xl font-bold tracking-tight">Resource Planner</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-border bg-card">
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground mb-1">Team Capacity</p>
            <p className="text-2xl font-bold font-mono">{totalCapacity}h</p>
            <p className="text-xs text-muted-foreground mt-1">per week</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground mb-1">Allocated</p>
            <p className="text-2xl font-bold font-mono">{totalAllocated}h</p>
            <p className="text-xs text-muted-foreground mt-1">
              {totalCapacity > 0 ? Math.round((totalAllocated / totalCapacity) * 100) : 0}% of capacity
            </p>
          </CardContent>
        </Card>
        <Card className={`border-border ${overloaded > 0 ? "border-red-500/30 bg-red-500/5" : "bg-card"}`}>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground mb-1">Overloaded</p>
            <p className={`text-2xl font-bold font-mono ${overloaded > 0 ? "text-red-400" : ""}`}>{overloaded}</p>
            <p className="text-xs text-muted-foreground mt-1">team member{overloaded !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
      </div>

      {/* Per-user capacity */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-base">Team Allocation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-5">
            {(capacity ?? []).map((c) => {
              const statusBadge: Record<string, string> = {
                under: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                at: "bg-amber-500/20 text-amber-400 border-amber-500/30",
                over: "bg-red-500/20 text-red-400 border-red-500/30",
              };
              const statusLabel: Record<string, string> = {
                under: "Available",
                at: "At capacity",
                over: "Overloaded",
              };

              return (
                <div key={c.user.id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="text-xs bg-primary/20 text-primary font-semibold">
                          {initials(c.user.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{c.user.name}</p>
                        <p className="text-xs text-muted-foreground">{c.user.role}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-muted-foreground">
                        {c.allocatedHours}h / {c.capacityHours}h
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] border ${statusBadge[c.status ?? ""] ?? ""}`}
                      >
                        {statusLabel[c.status ?? ""] ?? c.status}
                      </Badge>
                      <span className="text-sm font-bold font-mono w-10 text-right">{c.utilizationPercent}%</span>
                    </div>
                  </div>
                  <CapacityBar pct={c.utilizationPercent} status={c.status ?? ""} />
                  {c.remainingHours > 0 && (
                    <p className="text-xs text-muted-foreground text-right">
                      {c.remainingHours}h remaining capacity
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
