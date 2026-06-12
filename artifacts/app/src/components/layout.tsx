import { ReactNode } from "react";
import { Link, useLocation, useRoute } from "wouter";
import {
  LayoutDashboard,
  FolderKanban,
  GanttChartSquare,
  Users,
  Settings as SettingsIcon,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  SquareKanban,
  ListTodo,
  RefreshCw,
  Layers,
} from "lucide-react";
import { useGetProject, getGetProjectQueryKey } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";
import Topbar from "@/components/topbar";

interface LayoutProps {
  children: ReactNode;
}

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/" },
  { icon: FolderKanban, label: "Projects", href: "/projects" },
  { icon: GanttChartSquare, label: "Timeline", href: "/timeline" },
  { icon: Users, label: "Resource Planner", href: "/resource-planner" },
];

const projectTabs = [
  { icon: SquareKanban, label: "Board", segment: "board" },
  { icon: ListTodo, label: "Backlog", segment: "backlog" },
  { icon: RefreshCw, label: "Sprints", segment: "sprints" },
  { icon: Layers, label: "Epics", segment: "epics" },
];

function ContextualProjectNav({ collapsed }: { collapsed: boolean }) {
  const [matched, params] = useRoute("/projects/:projectId/*?");
  const [location] = useLocation();
  const projectId = matched ? Number(params?.projectId) : NaN;
  const { data: project } = useGetProject(projectId, {
    query: {
      enabled: Number.isFinite(projectId) && projectId > 0,
      queryKey: getGetProjectQueryKey(projectId),
    },
  });

  if (!matched || !Number.isFinite(projectId) || projectId <= 0) return null;

  const currentSegment = location.split("/")[3] || "board";

  return (
    <div className="mt-6">
      {!collapsed && (
        <div className="px-3 mb-2">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            {project?.name ?? "Project"}
          </span>
        </div>
      )}
      <nav className="space-y-1">
        {projectTabs.map((tab) => {
          const href = `/projects/${projectId}/${tab.segment}`;
          const isActive = currentSegment === tab.segment;
          return (
            <Link
              key={tab.segment}
              href={href}
              title={collapsed ? tab.label : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                collapsed && "justify-center px-0",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
            >
              <tab.icon className="w-4 h-4 shrink-0" />
              {!collapsed && tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden selection:bg-primary selection:text-primary-foreground">
      <aside
        className={cn(
          "border-r border-border bg-card flex-col justify-between hidden md:flex shrink-0 transition-all duration-200",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <div>
          <div
            className={cn(
              "h-14 flex items-center border-b border-border",
              collapsed ? "justify-center px-0" : "justify-between px-4"
            )}
          >
            {!collapsed && (
              <div className="flex items-center gap-2 text-primary font-bold tracking-tight">
                <Activity className="w-5 h-5" />
                <span>FlowBoard</span>
              </div>
            )}
            <button
              onClick={toggleSidebar}
              className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-md hover:bg-accent"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const isActive =
                location === item.href || (item.href !== "/" && location.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                    collapsed && "justify-center px-0",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  {!collapsed && item.label}
                </Link>
              );
            })}
            <ContextualProjectNav collapsed={collapsed} />
          </nav>
        </div>

        <div className="p-3 border-t border-border">
          <Link
            href="/settings"
            title={collapsed ? "Settings" : undefined}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
              collapsed && "justify-center px-0",
              location === "/settings"
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
          >
            <SettingsIcon className="w-4 h-4 shrink-0" />
            {!collapsed && "Settings"}
          </Link>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />
        <div className="flex-1 overflow-auto p-6">{children}</div>
      </main>
    </div>
  );
}
