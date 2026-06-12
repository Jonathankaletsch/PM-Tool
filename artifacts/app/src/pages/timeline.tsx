import { useState } from "react";
import { useGetTimeline, useListProjects } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

function initials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseDate(d: string | null | undefined): Date | null {
  if (!d) return null;
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function GanttRow({
  title,
  type,
  color,
  startDate,
  endDate,
  status,
  assigneeName,
  rangeStart,
  totalDays,
}: {
  title: string;
  type: "epic" | "issue";
  color: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  assigneeName?: string | null;
  rangeStart: Date;
  totalDays: number;
}) {
  const start = parseDate(startDate);
  const end = parseDate(endDate);

  const leftPct = start
    ? Math.max(0, Math.min(100, ((start.getTime() - rangeStart.getTime()) / (totalDays * 86400000)) * 100))
    : 0;
  const widthPct = start && end
    ? Math.max(2, Math.min(100 - leftPct, ((end.getTime() - start.getTime()) / (totalDays * 86400000)) * 100))
    : 4;

  const barColor = color ?? (type === "epic" ? "#6366f1" : "#0ea5e9");

  const STATUS_COLORS: Record<string, string> = {
    Done: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    "In Progress": "bg-amber-500/20 text-amber-400 border-amber-500/30",
    "To Do": "bg-slate-500/20 text-slate-400 border-slate-500/30",
    "In Review": "bg-blue-500/20 text-blue-400 border-blue-500/30",
    in_progress: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    planned: "bg-slate-500/20 text-slate-400 border-slate-500/30",
    done: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  };

  return (
    <div className="flex items-center gap-0 group hover:bg-accent/10 rounded transition-colors">
      <div className="w-72 shrink-0 flex items-center gap-2 pr-4 py-2">
        {type === "epic" ? (
          <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: barColor }} />
        ) : (
          <div className="w-2.5 h-2.5 rounded-full border-2 shrink-0" style={{ borderColor: barColor }} />
        )}
        <span className={`text-xs truncate ${type === "epic" ? "font-semibold" : "text-muted-foreground"}`}>
          {title}
        </span>
        {assigneeName && (
          <Avatar className="w-4 h-4 shrink-0 ml-auto">
            <AvatarFallback className="text-[8px] bg-primary/20 text-primary">{initials(assigneeName)}</AvatarFallback>
          </Avatar>
        )}
      </div>

      <div className="flex-1 relative h-8 flex items-center">
        <div
          className="absolute h-5 rounded flex items-center px-2 text-[10px] font-medium overflow-hidden whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity"
          style={{
            left: `${leftPct}%`,
            width: `${widthPct}%`,
            backgroundColor: `${barColor}33`,
            borderLeft: `3px solid ${barColor}`,
            color: barColor,
          }}
          title={`${startDate ?? "?"} → ${endDate ?? "?"}`}
        >
          {widthPct > 8 ? title.slice(0, 20) : ""}
        </div>
      </div>

      <div className="w-24 shrink-0 pl-2">
        <Badge variant="outline" className={`text-[9px] border ${STATUS_COLORS[status] ?? ""}`}>
          {status.replace("_", " ")}
        </Badge>
      </div>
    </div>
  );
}

const toISODate = (d: Date) => d.toISOString().slice(0, 10);

export default function Timeline() {
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const { data: projects } = useListProjects();

  const today = new Date();
  const rangeStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const rangeEnd = new Date(today.getFullYear(), today.getMonth() + 4, 0);
  const totalDays = Math.ceil((rangeEnd.getTime() - rangeStart.getTime()) / 86400000);

  const { data: timeline, isLoading } = useGetTimeline({
    projectId: projectFilter !== "all" ? Number(projectFilter) : undefined,
    startDate: toISODate(rangeStart),
    endDate: toISODate(rangeEnd),
  });

  const monthHeaders: { label: string; widthPct: number }[] = [];
  let cursor = new Date(rangeStart);
  while (cursor < rangeEnd) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const clampedEnd = monthEnd < rangeEnd ? monthEnd : rangeEnd;
    const days = Math.ceil((clampedEnd.getTime() - cursor.getTime()) / 86400000);
    monthHeaders.push({
      label: `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`,
      widthPct: (days / totalDays) * 100,
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  const epics = timeline?.items?.filter((i) => i.type === "epic") ?? [];
  const issues = timeline?.items?.filter((i) => i.type === "issue") ?? [];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Timeline</h1>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="w-48 bg-background border-border">
            <SelectValue placeholder="All projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects?.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((k) => <Skeleton key={k} className="h-10 w-full" />)}
        </div>
      ) : (
        <Card className="border-border bg-card overflow-hidden">
          <CardHeader className="pb-2 border-b border-border">
            <CardTitle className="text-sm flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm bg-primary" />
                Epics ({epics.length})
              </span>
              <span className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full border-2 border-sky-500" />
                Issues ({issues.length})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <div className="min-w-[900px]">
                <div className="flex border-b border-border bg-background/50">
                  <div className="w-72 shrink-0 px-4 py-2 text-xs font-semibold text-muted-foreground border-r border-border">Item</div>
                  <div className="flex-1 flex">
                    {monthHeaders.map((m, i) => (
                      <div
                        key={i}
                        className="text-xs font-medium text-muted-foreground py-2 px-2 border-l border-border/50 first:border-l-0"
                        style={{ width: `${m.widthPct}%` }}
                      >
                        {m.label}
                      </div>
                    ))}
                  </div>
                  <div className="w-24 shrink-0 py-2 pl-2 text-xs font-semibold text-muted-foreground">Status</div>
                </div>

                <div className="px-4">
                  {epics.length > 0 && (
                    <div className="py-2">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-2">Epics</p>
                      {epics.map((item) => (
                        <GanttRow
                          key={`epic-${item.id}`}
                          title={item.title}
                          type="epic"
                          color={item.color ?? null}
                          startDate={item.startDate ?? null}
                          endDate={item.endDate ?? null}
                          status={item.status ?? ""}
                          rangeStart={rangeStart}
                          totalDays={totalDays}
                        />
                      ))}
                    </div>
                  )}

                  {issues.length > 0 && (
                    <div className="py-2 border-t border-border/50">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-2">Issues</p>
                      {issues.map((item) => (
                        <GanttRow
                          key={`issue-${item.id}`}
                          title={item.title}
                          type="issue"
                          color={null}
                          startDate={item.startDate ?? null}
                          endDate={item.endDate ?? null}
                          status={item.status ?? ""}
                          assigneeName={item.assignee?.name}
                          rangeStart={rangeStart}
                          totalDays={totalDays}
                        />
                      ))}
                    </div>
                  )}

                  {epics.length === 0 && issues.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground text-sm">
                      No timeline data for the selected project
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
