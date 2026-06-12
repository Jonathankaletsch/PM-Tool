import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useRoute, Link } from "wouter";
import { useQueries } from "@tanstack/react-query";
import {
  useListProjects,
  useGetProject,
  listIssues,
  getListIssuesQueryKey,
  getGetProjectQueryKey,
} from "@workspace/api-client-react";
import { Search, ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAppStore } from "@/store/app-store";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

const ROUTE_LABELS: Record<string, string> = {
  "": "Dashboard",
  projects: "Projects",
  timeline: "Timeline",
  "resource-planner": "Resource Planner",
  settings: "Settings",
};

function Breadcrumbs() {
  const [location] = useLocation();
  const [isProject, projectParams] = useRoute("/projects/:projectId/*?");
  const projectId = isProject ? Number(projectParams?.projectId) : NaN;
  const { data: project } = useGetProject(projectId, {
    query: {
      enabled: Number.isFinite(projectId) && projectId > 0,
      queryKey: getGetProjectQueryKey(projectId),
    },
  });

  const segments = location.split("/").filter(Boolean);

  const crumbs: { label: string; href?: string }[] = [];
  if (segments.length === 0) {
    crumbs.push({ label: "Dashboard" });
  } else if (segments[0] === "projects" && segments[1]) {
    crumbs.push({ label: "Projects", href: "/projects" });
    crumbs.push({ label: project?.name ?? `Project ${segments[1]}`, href: `/projects/${segments[1]}/board` });
    const tab = segments[2];
    if (tab) {
      crumbs.push({ label: tab.charAt(0).toUpperCase() + tab.slice(1) });
    }
  } else {
    crumbs.push({ label: ROUTE_LABELS[segments[0]] ?? segments[0] });
  }

  return (
    <nav className="flex items-center gap-1.5 text-sm min-w-0">
      {crumbs.map((c, i) => (
        <div key={i} className="flex items-center gap-1.5 min-w-0">
          {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
          {c.href && i < crumbs.length - 1 ? (
            <Link
              href={c.href}
              className="text-muted-foreground hover:text-foreground transition-colors truncate"
            >
              {c.label}
            </Link>
          ) : (
            <span className="font-medium text-foreground truncate">{c.label}</span>
          )}
        </div>
      ))}
    </nav>
  );
}

function GlobalSearch() {
  const [, navigate] = useLocation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: projects = [] } = useListProjects();

  const issueQueries = useQueries({
    queries: projects.map((p) => ({
      queryKey: getListIssuesQueryKey(p.id),
      queryFn: () => listIssues(p.id),
      staleTime: 30_000,
    })),
  });

  const allIssues = useMemo(
    () => issueQueries.flatMap((q) => q.data ?? []),
    [issueQueries]
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allIssues
      .filter(
        (i) =>
          i.issueKey?.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q) ||
          String(i.id) === q
      )
      .slice(0, 8);
  }, [query, allIssues]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleSelect = (projectId: number, issueId: number) => {
    setOpen(false);
    setQuery("");
    navigate(`/projects/${projectId}/board?issue=${issueId}`);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search issues by key or title..."
          className="w-full h-9 pl-9 pr-3 rounded-md bg-background border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 focus:border-primary/50"
        />
      </div>
      {open && query.trim() && (
        <div className="absolute top-full mt-1.5 w-full rounded-md border border-border bg-card shadow-xl z-50 overflow-hidden">
          {results.length === 0 ? (
            <div className="px-3 py-4 text-sm text-muted-foreground text-center">
              No matching issues
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {results.map((issue) => (
                <li key={issue.id}>
                  <button
                    onClick={() => handleSelect(issue.projectId, issue.id)}
                    className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-accent transition-colors"
                  >
                    <span className="text-xs font-mono text-muted-foreground shrink-0 w-16">
                      {issue.issueKey}
                    </span>
                    <span className="text-sm truncate flex-1">{issue.title}</span>
                    <span
                      className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded border border-border text-muted-foreground shrink-0"
                      )}
                    >
                      {issue.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function Topbar() {
  const currentUser = useAppStore((s) => s.currentUser);

  return (
    <header className="h-14 border-b border-border bg-card/50 backdrop-blur-sm flex items-center gap-4 px-4 md:px-6 shrink-0">
      <div className="md:hidden flex items-center gap-2 text-primary font-bold shrink-0">
        FlowBoard
      </div>
      <div className="hidden md:block shrink-0">
        <Breadcrumbs />
      </div>
      <div className="flex-1 flex justify-center md:justify-end">
        <GlobalSearch />
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <Avatar className="w-8 h-8">
          <AvatarFallback className="text-xs bg-primary/20 text-primary font-semibold">
            {initials(currentUser.name)}
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
