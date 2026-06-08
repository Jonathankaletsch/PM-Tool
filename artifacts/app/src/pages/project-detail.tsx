import { useState } from "react";
import { useRoute } from "wouter";
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
} from "@hello-pangea/dnd";
import {
  useGetProject,
  useListIssues,
  useUpdateIssue,
  useListSprints,
  useListEpics,
  useCreateIssue,
  getListIssuesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import IssueDrawer from "@/components/issue-drawer";
import { Plus, Zap, Clock } from "lucide-react";
import type { IssueDetail } from "@workspace/api-client-react";

const COLUMNS: { id: IssueDetail["status"]; label: string; color: string }[] = [
  { id: "To Do", label: "To Do", color: "border-slate-500" },
  { id: "In Progress", label: "In Progress", color: "border-amber-500" },
  { id: "In Review", label: "In Review", color: "border-blue-500" },
  { id: "Done", label: "Done", color: "border-emerald-500" },
];

const TYPE_COLORS: Record<string, string> = {
  Bug: "bg-red-500/20 text-red-400 border-red-500/30",
  Story: "bg-violet-500/20 text-violet-400 border-violet-500/30",
  Task: "bg-sky-500/20 text-sky-400 border-sky-500/30",
};

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface CreateIssueDialogProps {
  open: boolean;
  onClose: () => void;
  projectId: number;
  sprintId?: number;
  epicOptions: { id: number; title: string; color: string }[];
}

function CreateIssueDialog({ open, onClose, projectId, sprintId, epicOptions }: CreateIssueDialogProps) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"Task" | "Bug" | "Story">("Task");
  const [epicId, setEpicId] = useState<string>("");
  const [storyPoints, setStoryPoints] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { mutateAsync: createIssue } = useCreateIssue({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListIssuesQueryKey({ projectId }) });
      },
    },
  });

  const handleSubmit = async () => {
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await createIssue({
        projectId,
        data: {
          title: title.trim(),
          description: description.trim() || null,
          type,
          status: "To Do",
          reporterId: 1,
          epicId: epicId ? Number(epicId) : null,
          storyPoints: storyPoints ? Number(storyPoints) : null,
          sprintId: sprintId ?? null,
        },
      });
      setTitle("");
      setDescription("");
      setType("Task");
      setEpicId("");
      setStoryPoints("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-card border-border">
        <DialogHeader>
          <DialogTitle>Create Issue</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Type</label>
              <Select value={type} onValueChange={(v) => setType(v as any)}>
                <SelectTrigger className="bg-background border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Task">Task</SelectItem>
                  <SelectItem value="Bug">Bug</SelectItem>
                  <SelectItem value="Story">Story</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Story Points</label>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="0"
                value={storyPoints}
                onChange={(e) => setStoryPoints(e.target.value)}
                className="bg-background border-border"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Title *</label>
            <Input
              placeholder="Issue title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-background border-border"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Description</label>
            <Textarea
              placeholder="Describe the issue..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="bg-background border-border resize-none"
            />
          </div>
          {epicOptions.length > 0 && (
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Epic</label>
              <Select value={epicId} onValueChange={setEpicId}>
                <SelectTrigger className="bg-background border-border">
                  <SelectValue placeholder="No epic" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No epic</SelectItem>
                  {epicOptions.map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {e.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!title.trim() || submitting}
            onClick={handleSubmit}
            className="bg-primary text-primary-foreground"
          >
            {submitting ? "Creating..." : "Create Issue"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function IssueCard({
  issue,
  index,
  onClick,
}: {
  issue: IssueDetail;
  index: number;
  onClick: () => void;
}) {
  return (
    <Draggable draggableId={String(issue.id)} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={onClick}
          className={`p-3 rounded-lg border cursor-pointer transition-all mb-2 select-none ${
            snapshot.isDragging
              ? "bg-primary/10 border-primary shadow-lg shadow-primary/10 rotate-1"
              : "bg-card border-border hover:border-primary/40 hover:bg-accent/30"
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="text-xs font-mono text-muted-foreground">{issue.issueKey}</span>
            <Badge
              variant="outline"
              className={`text-[10px] px-1.5 py-0 border ${TYPE_COLORS[issue.type] ?? ""}`}
            >
              {issue.type}
            </Badge>
          </div>
          <p className="text-sm font-medium leading-snug mb-3 line-clamp-2">{issue.title}</p>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {issue.epic && (
                <div
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium"
                  style={{
                    backgroundColor: `${issue.epic.color}22`,
                    color: issue.epic.color,
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: issue.epic.color }} />
                  {issue.epic.title.slice(0, 12)}
                </div>
              )}
              {issue.storyPoints != null && (
                <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                  <Zap className="w-2.5 h-2.5" />
                  {issue.storyPoints}
                </div>
              )}
              {issue.remainingHours != null && issue.remainingHours > 0 && (
                <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                  <Clock className="w-2.5 h-2.5" />
                  {issue.remainingHours}h
                </div>
              )}
            </div>
            {issue.assignee && (
              <Avatar className="w-6 h-6 shrink-0">
                <AvatarFallback className="text-[10px] bg-primary/20 text-primary font-semibold">
                  {initials(issue.assignee.name)}
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
      )}
    </Draggable>
  );
}

function KanbanBoard({
  issues,
  projectId,
  onIssueClick,
  epicOptions,
}: {
  issues: IssueDetail[];
  projectId: number;
  onIssueClick: (id: number) => void;
  epicOptions: { id: number; title: string; color: string }[];
}) {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const { mutateAsync: updateIssue } = useUpdateIssue({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListIssuesQueryKey({ projectId }) });
      },
    },
  });

  const grouped = COLUMNS.reduce(
    (acc, col) => {
      acc[col.id] = issues.filter((i) => i.status === col.id);
      return acc;
    },
    {} as Record<string, IssueDetail[]>
  );

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const newStatus = destination.droppableId as IssueDetail["status"];
    await updateIssue({
      issueId: Number(draggableId),
      data: { status: newStatus },
    });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">{issues.length} issue{issues.length !== 1 ? "s" : ""}</p>
        <Button size="sm" onClick={() => setCreateOpen(true)} className="bg-primary text-primary-foreground h-8">
          <Plus className="w-3.5 h-3.5 mr-1.5" /> Create Issue
        </Button>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4 flex-1">
          {COLUMNS.map((col) => (
            <div key={col.id} className="flex-shrink-0 w-72">
              <div className={`flex items-center justify-between mb-3 pb-2 border-b-2 ${col.color}`}>
                <span className="text-sm font-semibold">{col.label}</span>
                <span className="text-xs font-mono text-muted-foreground bg-background px-1.5 py-0.5 rounded">
                  {grouped[col.id]?.length ?? 0}
                </span>
              </div>
              <Droppable droppableId={col.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`min-h-[200px] rounded-lg p-2 transition-colors ${
                      snapshot.isDraggingOver ? "bg-primary/5 border border-dashed border-primary/30" : "bg-background/30"
                    }`}
                  >
                    {(grouped[col.id] ?? []).map((issue, index) => (
                      <IssueCard
                        key={issue.id}
                        issue={issue}
                        index={index}
                        onClick={() => onIssueClick(issue.id)}
                      />
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      <CreateIssueDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        projectId={projectId}
        epicOptions={epicOptions}
      />
    </div>
  );
}

function BacklogView({
  issues,
  projectId,
  epicOptions,
  onIssueClick,
}: {
  issues: IssueDetail[];
  projectId: number;
  epicOptions: { id: number; title: string; color: string }[];
  onIssueClick: (id: number) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const backlog = issues.filter((i) => i.sprintIds.length === 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-muted-foreground">{backlog.length} unassigned issue{backlog.length !== 1 ? "s" : ""}</span>
        <Button size="sm" onClick={() => setCreateOpen(true)} className="bg-primary text-primary-foreground h-8">
          <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Issue
        </Button>
      </div>
      <div className="space-y-2">
        {backlog.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm border border-dashed border-border rounded-lg">
            No backlog issues — all issues are in sprints
          </div>
        ) : (
          backlog.map((issue) => (
            <div
              key={issue.id}
              onClick={() => onIssueClick(issue.id)}
              className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card hover:border-primary/40 hover:bg-accent/20 cursor-pointer transition-all"
            >
              <span className="text-xs font-mono text-muted-foreground w-16 shrink-0">{issue.issueKey}</span>
              <Badge variant="outline" className={`text-[10px] border shrink-0 ${TYPE_COLORS[issue.type] ?? ""}`}>
                {issue.type}
              </Badge>
              <span className="text-sm flex-1 truncate">{issue.title}</span>
              {issue.epic && (
                <div
                  className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0"
                  style={{ backgroundColor: `${issue.epic.color}22`, color: issue.epic.color }}
                >
                  {issue.epic.title.slice(0, 14)}
                </div>
              )}
              <Badge variant="outline" className="text-[10px] border border-border shrink-0">{issue.status}</Badge>
              {issue.assignee && (
                <Avatar className="w-6 h-6 shrink-0">
                  <AvatarFallback className="text-[10px] bg-primary/20 text-primary font-semibold">
                    {initials(issue.assignee.name)}
                  </AvatarFallback>
                </Avatar>
              )}
            </div>
          ))
        )}
      </div>
      <CreateIssueDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        projectId={projectId}
        epicOptions={epicOptions}
      />
    </div>
  );
}

function SprintsView({
  projectId,
  allIssues,
  onIssueClick,
  epicOptions,
}: {
  projectId: number;
  allIssues: IssueDetail[];
  onIssueClick: (id: number) => void;
  epicOptions: { id: number; title: string; color: string }[];
}) {
  const { data: sprints } = useListSprints(projectId);
  const [createOpen, setCreateOpen] = useState<number | null>(null);

  if (!sprints) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-6">
      {sprints.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground border border-dashed border-border rounded-lg">
          No sprints yet
        </div>
      ) : (
        sprints.map((sprint) => {
          const sprintIssues = allIssues.filter((i) => i.sprintIds.includes(sprint.id));
          const done = sprintIssues.filter((i) => i.status === "Done").length;
          const total = sprintIssues.length;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          const statusColors: Record<string, string> = {
            active: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
            completed: "bg-slate-500/20 text-slate-400 border-slate-500/30",
            planned: "bg-amber-500/20 text-amber-400 border-amber-500/30",
          };

          return (
            <div key={sprint.id} className="border border-border rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 bg-background border-b border-border">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-sm">{sprint.name}</span>
                  <Badge variant="outline" className={`text-[10px] border ${statusColors[sprint.status] ?? ""}`}>
                    {sprint.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {sprint.startDate} → {sprint.endDate}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-muted-foreground">{done}/{total} done · {pct}%</span>
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setCreateOpen(sprint.id)}>
                    <Plus className="w-3 h-3 mr-1" /> Add
                  </Button>
                </div>
              </div>
              {sprint.goal && (
                <div className="px-4 py-2 bg-background/50 border-b border-border text-xs text-muted-foreground">
                  Goal: {sprint.goal}
                </div>
              )}
              {/* Progress bar */}
              <div className="h-1 bg-border">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="p-3 space-y-1.5">
                {sprintIssues.length === 0 ? (
                  <p className="text-center py-4 text-xs text-muted-foreground">No issues in this sprint</p>
                ) : (
                  sprintIssues.map((issue) => (
                    <div
                      key={issue.id}
                      onClick={() => onIssueClick(issue.id)}
                      className="flex items-center gap-3 p-2.5 rounded-md border border-border hover:border-primary/40 hover:bg-accent/20 cursor-pointer transition-all"
                    >
                      <span className="text-xs font-mono text-muted-foreground w-14 shrink-0">{issue.issueKey}</span>
                      <Badge variant="outline" className={`text-[10px] border shrink-0 ${TYPE_COLORS[issue.type] ?? ""}`}>
                        {issue.type}
                      </Badge>
                      <span className="text-sm flex-1 truncate">{issue.title}</span>
                      <Badge variant="outline" className="text-[10px] border border-border shrink-0">{issue.status}</Badge>
                      {issue.assignee && (
                        <Avatar className="w-6 h-6 shrink-0">
                          <AvatarFallback className="text-[10px] bg-primary/20 text-primary font-semibold">
                            {initials(issue.assignee.name)}
                          </AvatarFallback>
                        </Avatar>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })
      )}
      {createOpen && (
        <CreateIssueDialog
          open
          onClose={() => setCreateOpen(null)}
          projectId={projectId}
          sprintId={createOpen}
          epicOptions={epicOptions}
        />
      )}
    </div>
  );
}

function EpicsView({
  projectId,
  allIssues,
  onIssueClick,
}: {
  projectId: number;
  allIssues: IssueDetail[];
  onIssueClick: (id: number) => void;
}) {
  const { data: epics } = useListEpics({ projectId });
  if (!epics) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-4">
      {epics.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground border border-dashed border-border rounded-lg">
          No epics yet
        </div>
      ) : (
        epics.map((epic) => {
          const epicIssues = allIssues.filter((i) => i.epicId === epic.id);
          const done = epicIssues.filter((i) => i.status === "Done").length;
          const pct = epicIssues.length > 0 ? Math.round((done / epicIssues.length) * 100) : 0;
          const statusColors: Record<string, string> = {
            in_progress: "bg-amber-500/20 text-amber-400 border-amber-500/30",
            planned: "bg-slate-500/20 text-slate-400 border-slate-500/30",
            done: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
          };

          return (
            <div key={epic.id} className="border border-border rounded-lg overflow-hidden">
              <div
                className="flex items-center gap-3 px-4 py-3 border-b border-border"
                style={{ borderLeftWidth: 3, borderLeftColor: epic.color }}
              >
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: epic.color }} />
                <span className="font-semibold text-sm flex-1">{epic.title}</span>
                <Badge variant="outline" className={`text-[10px] border ${statusColors[epic.status] ?? ""}`}>
                  {epic.status.replace("_", " ")}
                </Badge>
                {epic.targetStart && (
                  <span className="text-xs text-muted-foreground hidden sm:block">
                    {epic.targetStart} → {epic.targetEnd}
                  </span>
                )}
                <span className="text-xs font-mono text-muted-foreground">{done}/{epicIssues.length} · {pct}%</span>
              </div>
              <div className="h-1 bg-border">
                <div className="h-full transition-all" style={{ width: `${pct}%`, backgroundColor: epic.color }} />
              </div>
              <div className="p-3 space-y-1.5">
                {epicIssues.length === 0 ? (
                  <p className="text-center py-3 text-xs text-muted-foreground">No issues in this epic</p>
                ) : (
                  epicIssues.slice(0, 5).map((issue) => (
                    <div
                      key={issue.id}
                      onClick={() => onIssueClick(issue.id)}
                      className="flex items-center gap-3 p-2 rounded-md hover:bg-accent/20 cursor-pointer transition-all"
                    >
                      <span className="text-xs font-mono text-muted-foreground w-14 shrink-0">{issue.issueKey}</span>
                      <span className="text-sm flex-1 truncate">{issue.title}</span>
                      <Badge variant="outline" className="text-[10px] border border-border shrink-0">{issue.status}</Badge>
                    </div>
                  ))
                )}
                {epicIssues.length > 5 && (
                  <p className="text-xs text-muted-foreground text-center pt-1">+{epicIssues.length - 5} more</p>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

export default function ProjectDetail() {
  const [, params] = useRoute("/projects/:projectId/*?");
  const projectId = Number(params?.projectId);
  const [selectedIssueId, setSelectedIssueId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState("board");

  const { data: project } = useGetProject(projectId, {
    query: { enabled: !!projectId },
  });

  const { data: issues = [], isLoading: issuesLoading } = useListIssues(
    projectId,
    undefined,
    { query: { enabled: !!projectId } }
  );

  const { data: epics = [] } = useListEpics(projectId, {
    query: { enabled: !!projectId },
  });

  const epicOptions = epics.map((e) => ({ id: e.id, title: e.title, color: e.color }));
  const issuesQueryKey = getListIssuesQueryKey(projectId);

  if (!projectId) return null;

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {project?.name ?? `Project ${projectId}`}
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs font-mono text-muted-foreground">{project?.key}</span>
            {project?.status && (
              <Badge variant="outline" className="text-[10px] border border-border capitalize">
                {project.status}
              </Badge>
            )}
            {project?.lead && (
              <span className="text-xs text-muted-foreground">Lead: {project.lead.name}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">{issues.length} issues</span>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-background border border-border">
          <TabsTrigger value="board">Board</TabsTrigger>
          <TabsTrigger value="backlog">Backlog</TabsTrigger>
          <TabsTrigger value="sprints">Sprints</TabsTrigger>
          <TabsTrigger value="epics">Epics</TabsTrigger>
        </TabsList>

        <TabsContent value="board" className="mt-4">
          {issuesLoading ? (
            <div className="flex gap-4">
              {COLUMNS.map((c) => (
                <div key={c.id} className="flex-shrink-0 w-72 space-y-2">
                  <Skeleton className="h-6 w-32" />
                  {[1, 2].map((k) => <Skeleton key={k} className="h-24 w-full" />)}
                </div>
              ))}
            </div>
          ) : (
            <KanbanBoard
              issues={issues}
              projectId={projectId}
              onIssueClick={setSelectedIssueId}
              epicOptions={epicOptions}
            />
          )}
        </TabsContent>

        <TabsContent value="backlog" className="mt-4">
          {issuesLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((k) => <Skeleton key={k} className="h-12 w-full" />)}
            </div>
          ) : (
            <BacklogView
              issues={issues}
              projectId={projectId}
              epicOptions={epicOptions}
              onIssueClick={setSelectedIssueId}
            />
          )}
        </TabsContent>

        <TabsContent value="sprints" className="mt-4">
          <SprintsView
            projectId={projectId}
            allIssues={issues}
            onIssueClick={setSelectedIssueId}
            epicOptions={epicOptions}
          />
        </TabsContent>

        <TabsContent value="epics" className="mt-4">
          <EpicsView
            projectId={projectId}
            allIssues={issues}
            onIssueClick={setSelectedIssueId}
          />
        </TabsContent>
      </Tabs>

      <IssueDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        queryKey={issuesQueryKey}
      />
    </div>
  );
}
