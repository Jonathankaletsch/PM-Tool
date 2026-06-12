import { useState } from "react";
import {
  useGetVelocity,
  getGetVelocityQueryKey,
  useListProjects,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

const chartConfig = {
  committedPoints: {
    label: "Committed",
    color: "hsl(var(--chart-1))",
  },
  completedPoints: {
    label: "Completed",
    color: "hsl(var(--chart-3))",
  },
} satisfies ChartConfig;

const ALL_PROJECTS = "all";

export function VelocityChart() {
  const [selectedProject, setSelectedProject] = useState<string>(ALL_PROJECTS);

  const { data: projects } = useListProjects();

  const projectId =
    selectedProject === ALL_PROJECTS ? null : Number(selectedProject);
  const params = projectId != null ? { projectId } : undefined;

  const { data, isLoading } = useGetVelocity(params, {
    query: {
      queryKey: getGetVelocityQueryKey(params),
    },
  });

  return (
    <Card className="border-border bg-card">
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
        <CardTitle>Sprint Velocity</CardTitle>
        <Select value={selectedProject} onValueChange={setSelectedProject}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_PROJECTS}>All projects</SelectItem>
            {projects?.map((project) => (
              <SelectItem key={project.id} value={String(project.id)}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[300px] w-full rounded-md" />
        ) : !data?.items?.length ? (
          <div className="flex h-[300px] items-center justify-center text-center text-sm text-muted-foreground">
            No sprint data yet. Create sprints and assign issues to see velocity.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <BarChart accessibilityLayer data={data.items} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border" />
              <XAxis
                dataKey="sprintName"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={{ fontSize: 12 }}
                interval={0}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={{ fontSize: 12 }}
                allowDecimals={false}
                label={{ value: "Story Points", angle: -90, position: "insideLeft", style: { fontSize: 12 } }}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="committedPoints" fill="var(--color-committedPoints)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="completedPoints" fill="var(--color-completedPoints)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
