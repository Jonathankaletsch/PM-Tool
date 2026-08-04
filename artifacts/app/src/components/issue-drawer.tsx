import { useEffect, useState } from "react";
import {
  useGetIssue,
  useUpdateIssue,
  useCreateComment,
  useListUsers,
  getGetIssueQueryKey,
} from "@workspace/api-client-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, Calendar, MessageSquare, AlignLeft, Zap, User } from "lucide-react";

interface IssueDrawerProps {
  issueId: number | null;
  onClose: () => void;
  queryKey?: readonly unknown[];
}

const STATUS_OPTIONS = ["To Do", "In Progress", "In Review", "Done"] as const;
const TYPE_COLORS: Record<string, string> = {
  Bug: "bg-red-500/20 text-red-400 border-red-500/30",
  Story: "bg-violet-500/20 text-violet-400 border-violet-500/30",
  Task: "bg-sky-500/20 text-sky-400 border-sky-500/30",
};
const STATUS_COLORS: Record<string, string> = {
  "To Do": "bg-slate-500/20 text-slate-400 border-slate-500/30",
  "In Progress": "bg-amber-500/20 text-amber-400 border-amber-500/30",
  "In Review": "bg-blue-500/20 text-blue-400 border-blue-500/30",
  Done: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
};

function initials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
}

export default function IssueDrawer({ issueId, onClose, queryKey }: IssueDrawerProps) {
  const qc = useQueryClient();
  const [comment, setComment] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftPoints, setDraftPoints] = useState("");
  const [draftStart, setDraftStart] = useState("");
  const [draftEnd, setDraftEnd] = useState("");

  const { data: issue, isLoading } = useGetIssue(issueId!, {
    query: { enabled: !!issueId, queryKey: getGetIssueQueryKey(issueId!) },
  });

  const { data: users } = useListUsers();

  // Re-sync the inline-edit drafts whenever a different issue loads.
  useEffect(() => {
    if (issue) {
      setDraftTitle(issue.title);
      setDraftDescription(issue.description ?? "");
      setDraftPoints(issue.storyPoints != null ? String(issue.storyPoints) : "");
      setDraftStart(issue.targetStart ?? "");
      setDraftEnd(issue.targetEnd ?? "");
    }
  }, [issue?.id]);

  const { mutateAsync: updateIssue } = useUpdateIssue({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: queryKey as any });
        if (issueId) qc.invalidateQueries({ queryKey: getGetIssueQueryKey(issueId) });
      },
    },
  });

  const { mutateAsync: createComment } = useCreateComment({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ["/api/issues", issueId] });
        setComment("");
        setSubmittingComment(false);
      },
    },
  });

  const handleStatusChange = async (status: string) => {
    if (!issue) return;
    await updateIssue({ issueId: issue.id, data: { status: status as any } });
  };

  const handleAssigneeChange = async (userId: string) => {
    if (!issue) return;
    await updateIssue({
      issueId: issue.id,
      data: { assigneeId: userId === "unassigned" ? null : Number(userId) },
    });
  };

  const handleTitleBlur = () => {
    if (!issue) return;
    const v = draftTitle.trim();
    if (!v || v === issue.title) {
      setDraftTitle(issue.title);
      return;
    }
    updateIssue({ issueId: issue.id, data: { title: v } });
  };

  const handleDescriptionBlur = () => {
    if (!issue) return;
    if (draftDescription === (issue.description ?? "")) return;
    updateIssue({ issueId: issue.id, data: { description: draftDescription || null } });
  };

  const handlePointsBlur = () => {
    if (!issue) return;
    const raw = draftPoints.trim();
    const parsed = raw === "" ? null : Number(raw);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      setDraftPoints(issue.storyPoints != null ? String(issue.storyPoints) : "");
      return;
    }
    if (parsed === (issue.storyPoints ?? null)) return;
    updateIssue({ issueId: issue.id, data: { storyPoints: parsed } });
  };

  const saveDate = (field: "targetStart" | "targetEnd", value: string) => {
    if (!issue) return;
    const previous = issue[field] ?? "";
    if (value === previous) return;
    if (field === "targetStart") setDraftStart(value);
    else setDraftEnd(value);
    updateIssue({ issueId: issue.id, data: { [field]: value || null } });
  };

  const handleCommentSubmit = async () => {
    if (!issue || !comment.trim()) return;
    setSubmittingComment(true);
    await createComment({ issueId: issue.id, data: { userId: 1, content: comment.trim() } });
  };

  return (
    <Sheet open={!!issueId} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full sm:w-[580px] sm:max-w-[580px] bg-card border-border overflow-y-auto p-0">
        {isLoading || !issue ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <>
            <SheetHeader className="p-6 pb-4 border-b border-border sticky top-0 bg-card z-10">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-mono text-muted-foreground">{issue.issueKey}</span>
                <Badge className={`text-xs border ${TYPE_COLORS[issue.type] ?? ""}`} variant="outline">{issue.type}</Badge>
                <Badge className={`text-xs border ${STATUS_COLORS[issue.status] ?? ""}`} variant="outline">{issue.status}</Badge>
              </div>
              <SheetTitle className="text-left text-xl leading-snug">
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onBlur={handleTitleBlur}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") {
                      setDraftTitle(issue.title);
                      e.currentTarget.blur();
                    }
                  }}
                  className="w-full bg-transparent text-xl font-semibold leading-snug rounded-md -mx-2 px-2 py-1 hover:bg-accent/40 focus:bg-background focus:outline-none focus:ring-1 focus:ring-primary/50 transition-colors"
                />
              </SheetTitle>
            </SheetHeader>

            <div className="p-6 space-y-6">
              {/* Meta fields */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Status</label>
                  <Select value={issue.status} onValueChange={handleStatusChange}>
                    <SelectTrigger className="h-8 text-sm bg-background border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Assignee</label>
                  <Select
                    value={issue.assignee?.id?.toString() ?? "unassigned"}
                    onValueChange={handleAssigneeChange}
                  >
                    <SelectTrigger className="h-8 text-sm bg-background border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {users?.map((u) => (
                        <SelectItem key={u.id} value={u.id.toString()}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-background border border-border flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Points</p>
                    <input
                      type="number"
                      min={0}
                      value={draftPoints}
                      onChange={(e) => setDraftPoints(e.target.value)}
                      onBlur={handlePointsBlur}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      placeholder="—"
                      className="w-full bg-transparent text-sm font-semibold rounded px-1 -mx-1 hover:bg-accent/40 focus:bg-card focus:outline-none focus:ring-1 focus:ring-primary/50 transition-colors"
                    />
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-background border border-border flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Estimate</p>
                    <p className="text-sm font-semibold">{issue.estimatedHours ? `${issue.estimatedHours}h` : "—"}</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-background border border-border flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Remaining</p>
                    <p className="text-sm font-semibold">{issue.remainingHours ? `${issue.remainingHours}h` : "—"}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-muted-foreground">
                  Start date
                  <input
                    type="date"
                    value={draftStart}
                    onChange={(e) => setDraftStart(e.target.value)}
                    onBlur={(e) => saveDate("targetStart", e.target.value)}
                    className="mt-1 block h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
                  />
                </label>
                <label className="text-xs text-muted-foreground">
                  End date
                  <input
                    type="date"
                    value={draftEnd}
                    onChange={(e) => setDraftEnd(e.target.value)}
                    onBlur={(e) => saveDate("targetEnd", e.target.value)}
                    className="mt-1 block h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
                  />
                </label>
              </div>

              {issue.epic && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Epic:</span>
                  <div
                    className="flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium"
                    style={{ backgroundColor: `${issue.epic.color ?? "#6366f1"}22`, color: issue.epic.color ?? undefined }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: issue.epic.color ?? undefined }} />
                    {issue.epic.title}
                  </div>
                </div>
              )}

              {/* Description */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <AlignLeft className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">Description</span>
                </div>
                <Textarea
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  onBlur={handleDescriptionBlur}
                  placeholder="Add a description..."
                  rows={4}
                  className="text-sm text-foreground/90 bg-background border-border leading-relaxed resize-none focus-visible:ring-1 focus-visible:ring-primary/50"
                />
              </div>

              {/* Reporter */}
              {issue.reporter && (
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Reporter:</span>
                  <div className="flex items-center gap-1.5">
                    <Avatar className="w-5 h-5">
                      <AvatarFallback className="text-[9px] bg-primary/20 text-primary">{initials(issue.reporter.name)}</AvatarFallback>
                    </Avatar>
                    <span className="text-xs font-medium">{issue.reporter.name}</span>
                  </div>
                </div>
              )}

              <Separator className="border-border" />

              {/* Worklogs */}
              {(issue.worklogs?.length ?? 0) > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-3">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Work Log</span>
                  </div>
                  <div className="space-y-2">
                    {issue.worklogs?.map((w) => (
                      <div key={w.id} className="flex items-center justify-between text-xs p-2 rounded bg-background border border-border">
                        <div className="flex items-center gap-2">
                          <Avatar className="w-5 h-5">
                            <AvatarFallback className="text-[9px] bg-primary/20 text-primary">
                              {w.user ? initials(w.user.name) : "?"}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-muted-foreground">{w.user?.name ?? "Unknown"}</span>
                          {w.description && <span className="text-foreground/70">— {w.description}</span>}
                        </div>
                        <span className="font-mono font-medium text-primary">{w.timeSpentHours}h · {w.logDate}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Comments */}
              <div>
                <div className="flex items-center gap-1.5 mb-3">
                  <MessageSquare className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">Comments ({issue.comments?.length ?? 0})</span>
                </div>
                <div className="space-y-3 mb-4">
                  {issue.comments?.map((c) => (
                    <div key={c.id} className="p-3 rounded-lg bg-background border border-border space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Avatar className="w-5 h-5">
                          <AvatarFallback className="text-[9px] bg-primary/20 text-primary">
                            {c.user ? initials(c.user.name) : "?"}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs font-semibold">{c.user?.name ?? "Unknown"}</span>
                        <span className="text-xs text-muted-foreground ml-auto">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/90 leading-relaxed pl-7">{c.content}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <Textarea
                    placeholder="Add a comment..."
                    className="text-sm bg-background border-border resize-none"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <Button
                    size="sm"
                    disabled={!comment.trim() || submittingComment}
                    onClick={handleCommentSubmit}
                    className="bg-primary text-primary-foreground"
                  >
                    {submittingComment ? "Saving..." : "Add Comment"}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
