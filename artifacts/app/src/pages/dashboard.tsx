import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FolderKanban, AlertCircle, RefreshCw, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { VelocityChart } from "@/components/velocity-chart";

export default function Dashboard() {
  const { data: summary, isLoading } = useGetDashboardSummary({
    query: {
      queryKey: getGetDashboardSummaryQueryKey()
    }
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 w-full rounded-md" />)}
        </div>
        <Skeleton className="h-[400px] w-full rounded-md" />
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Active Projects" value={summary.totalProjects} icon={FolderKanban} />
        <StatCard title="Open Issues" value={summary.openIssues} icon={AlertCircle} />
        <StatCard title="Active Sprints" value={summary.activeSprints} icon={RefreshCw} />
        <StatCard title="Team Members" value={summary.teamMembers} icon={Users} />
      </div>

      <VelocityChart />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 border-border bg-card">
          <CardHeader>
            <CardTitle>Recent Issues</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {summary.recentIssues?.length ? summary.recentIssues.map(issue => (
                <div key={issue.id} className="flex items-center justify-between p-3 border border-border rounded-md hover:bg-accent/50 transition-colors">
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm flex items-center gap-2">
                      <span className="text-muted-foreground">{issue.issueKey}</span>
                      {issue.title}
                    </span>
                    <span className="text-xs text-muted-foreground">Assigned to: {issue.assignee?.name || 'Unassigned'}</span>
                  </div>
                  <Badge variant="outline" className="capitalize">{issue.status.replace('_', ' ')}</Badge>
                </div>
              )) : (
                <div className="text-center py-8 text-muted-foreground text-sm">No recent issues</div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle>Issues by Status</CardTitle>
          </CardHeader>
          <CardContent>
             <div className="space-y-4">
              {Object.entries(summary.issuesByStatus || {}).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground capitalize">{status.replace('_', ' ')}</span>
                  <span className="font-medium font-mono">{count as number}</span>
                </div>
              ))}
             </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon }: { title: string, value: number, icon: any }) {
  return (
    <Card className="border-border bg-card">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="w-4 h-4 text-primary" />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold font-mono">{value}</div>
      </CardContent>
    </Card>
  );
}
