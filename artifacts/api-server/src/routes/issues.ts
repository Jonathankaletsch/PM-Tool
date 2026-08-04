import { Router, type IRouter } from "express";
import { eq, and, inArray, sql } from "drizzle-orm";
import {
  db,
  issuesTable,
  usersTable,
  epicsTable,
  sprintsTable,
  issueSprintMappingTable,
  commentsTable,
  worklogsTable,
} from "@workspace/db";
import {
  ListIssuesParams,
  ListIssuesQueryParams,
  ListIssuesResponse,
  CreateIssueParams,
  CreateIssueBody,
  GetIssueParams,
  GetIssueResponse,
  UpdateIssueParams,
  UpdateIssueBody,
  UpdateIssueResponse,
  DeleteIssueParams,
  AssignIssueToSprintParams,
  AssignIssueToSprintBody,
  AssignIssueToSprintResponse,
} from "@workspace/api-zod";
import { serializeDates, nullifyIfEmpty, dateOnly } from "../lib/serialize";

const router: IRouter = Router();

async function buildIssueDetail(issueId: number) {
  const [issue] = await db
    .select({
      id: issuesTable.id,
      projectId: issuesTable.projectId,
      issueKey: issuesTable.issueKey,
      epicId: issuesTable.epicId,
      type: issuesTable.type,
      status: issuesTable.status,
      title: issuesTable.title,
      description: issuesTable.description,
      assigneeId: issuesTable.assigneeId,
      reporterId: issuesTable.reporterId,
      storyPoints: issuesTable.storyPoints,
      estimatedHours: issuesTable.estimatedHours,
      remainingHours: issuesTable.remainingHours,
      targetStart: issuesTable.targetStart,
      targetEnd: issuesTable.targetEnd,
      createdAt: issuesTable.createdAt,
      updatedAt: issuesTable.updatedAt,
      assignee: {
        id: sql<number>`a.id`,
        name: sql<string>`a.name`,
        email: sql<string>`a.email`,
        role: sql<string>`a.role`,
        capacityPerWeekHours: sql<number>`a.capacity_per_week_hours`,
        avatarUrl: sql<string | null>`a.avatar_url`,
        createdAt: sql<string>`a.created_at`,
      },
      reporter: {
        id: sql<number>`r.id`,
        name: sql<string>`r.name`,
        email: sql<string>`r.email`,
        role: sql<string>`r.role`,
        capacityPerWeekHours: sql<number>`r.capacity_per_week_hours`,
        avatarUrl: sql<string | null>`r.avatar_url`,
        createdAt: sql<string>`r.created_at`,
      },
      epic: {
        id: epicsTable.id,
        projectId: epicsTable.projectId,
        title: epicsTable.title,
        color: epicsTable.color,
        targetStart: epicsTable.targetStart,
        targetEnd: epicsTable.targetEnd,
        status: epicsTable.status,
      },
    })
    .from(issuesTable)
    .leftJoin(sql`users a`, sql`a.id = ${issuesTable.assigneeId}`)
    .leftJoin(sql`users r`, sql`r.id = ${issuesTable.reporterId}`)
    .leftJoin(epicsTable, eq(issuesTable.epicId, epicsTable.id))
    .where(eq(issuesTable.id, issueId));

  if (!issue) return null;

  const sprintLinks = await db
    .select({ sprintId: issueSprintMappingTable.sprintId })
    .from(issueSprintMappingTable)
    .where(eq(issueSprintMappingTable.issueId, issueId));
  const sprintIds = sprintLinks.map((s) => s.sprintId);

  const comments = await db
    .select({
      id: commentsTable.id,
      issueId: commentsTable.issueId,
      userId: commentsTable.userId,
      content: commentsTable.content,
      createdAt: commentsTable.createdAt,
      user: {
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        capacityPerWeekHours: usersTable.capacityPerWeekHours,
        avatarUrl: usersTable.avatarUrl,
        createdAt: usersTable.createdAt,
      },
    })
    .from(commentsTable)
    .leftJoin(usersTable, eq(commentsTable.userId, usersTable.id))
    .where(eq(commentsTable.issueId, issueId))
    .orderBy(commentsTable.createdAt);

  const worklogs = await db
    .select({
      id: worklogsTable.id,
      issueId: worklogsTable.issueId,
      userId: worklogsTable.userId,
      timeSpentHours: worklogsTable.timeSpentHours,
      logDate: worklogsTable.logDate,
      description: worklogsTable.description,
      user: {
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        capacityPerWeekHours: usersTable.capacityPerWeekHours,
        avatarUrl: usersTable.avatarUrl,
        createdAt: usersTable.createdAt,
      },
    })
    .from(worklogsTable)
    .leftJoin(usersTable, eq(worklogsTable.userId, usersTable.id))
    .where(eq(worklogsTable.issueId, issueId))
    .orderBy(worklogsTable.logDate);

  return serializeDates({
    ...issue,
    assignee: nullifyIfEmpty(issue.assignee),
    reporter: nullifyIfEmpty(issue.reporter),
    epic: nullifyIfEmpty(issue.epic),
    sprintIds,
    comments: comments.map((c) => ({ ...c, user: nullifyIfEmpty(c.user) })),
    worklogs: worklogs.map((w) => ({ ...w, user: nullifyIfEmpty(w.user) })),
  });
}

router.get("/projects/:projectId/issues", async (req, res): Promise<void> => {
  const params = ListIssuesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const query = ListIssuesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { projectId } = params.data;
  const { sprintId, status, assigneeId, epicId } = query.data;

  const conditions = [eq(issuesTable.projectId, projectId)];
  if (status) conditions.push(eq(issuesTable.status, status as any));
  if (assigneeId) conditions.push(eq(issuesTable.assigneeId, assigneeId));
  if (epicId) conditions.push(eq(issuesTable.epicId, epicId));

  let filteredIssueIds: number[] | undefined;
  if (sprintId) {
    const links = await db
      .select({ issueId: issueSprintMappingTable.issueId })
      .from(issueSprintMappingTable)
      .where(eq(issueSprintMappingTable.sprintId, sprintId));
    filteredIssueIds = links.map((l) => l.issueId);
    if (filteredIssueIds.length === 0) {
      res.json([]);
      return;
    }
    conditions.push(inArray(issuesTable.id, filteredIssueIds));
  }

  const issues = await db
    .select({
      id: issuesTable.id,
      projectId: issuesTable.projectId,
      issueKey: issuesTable.issueKey,
      epicId: issuesTable.epicId,
      type: issuesTable.type,
      status: issuesTable.status,
      title: issuesTable.title,
      description: issuesTable.description,
      assigneeId: issuesTable.assigneeId,
      reporterId: issuesTable.reporterId,
      storyPoints: issuesTable.storyPoints,
      estimatedHours: issuesTable.estimatedHours,
      remainingHours: issuesTable.remainingHours,
      targetStart: issuesTable.targetStart,
      targetEnd: issuesTable.targetEnd,
      createdAt: issuesTable.createdAt,
      updatedAt: issuesTable.updatedAt,
      assignee: {
        id: sql<number>`a.id`,
        name: sql<string>`a.name`,
        email: sql<string>`a.email`,
        role: sql<string>`a.role`,
        capacityPerWeekHours: sql<number>`a.capacity_per_week_hours`,
        avatarUrl: sql<string | null>`a.avatar_url`,
        createdAt: sql<string>`a.created_at`,
      },
      reporter: {
        id: sql<number>`r.id`,
        name: sql<string>`r.name`,
        email: sql<string>`r.email`,
        role: sql<string>`r.role`,
        capacityPerWeekHours: sql<number>`r.capacity_per_week_hours`,
        avatarUrl: sql<string | null>`r.avatar_url`,
        createdAt: sql<string>`r.created_at`,
      },
      epic: {
        id: epicsTable.id,
        projectId: epicsTable.projectId,
        title: epicsTable.title,
        color: epicsTable.color,
        targetStart: epicsTable.targetStart,
        targetEnd: epicsTable.targetEnd,
        status: epicsTable.status,
      },
    })
    .from(issuesTable)
    .leftJoin(sql`users a`, sql`a.id = ${issuesTable.assigneeId}`)
    .leftJoin(sql`users r`, sql`r.id = ${issuesTable.reporterId}`)
    .leftJoin(epicsTable, eq(issuesTable.epicId, epicsTable.id))
    .where(and(...conditions))
    .orderBy(issuesTable.createdAt);

  const allIssueIds = issues.map((i) => i.id);
  let sprintLinks: { issueId: number; sprintId: number }[] = [];
  if (allIssueIds.length > 0) {
    sprintLinks = await db
      .select({ issueId: issueSprintMappingTable.issueId, sprintId: issueSprintMappingTable.sprintId })
      .from(issueSprintMappingTable)
      .where(inArray(issueSprintMappingTable.issueId, allIssueIds));
  }
  const sprintMap = new Map<number, number[]>();
  for (const link of sprintLinks) {
    const arr = sprintMap.get(link.issueId) ?? [];
    arr.push(link.sprintId);
    sprintMap.set(link.issueId, arr);
  }

  const result = serializeDates(
    issues.map((i) => ({
      ...i,
      assignee: nullifyIfEmpty(i.assignee),
      reporter: nullifyIfEmpty(i.reporter),
      epic: nullifyIfEmpty(i.epic),
      sprintIds: sprintMap.get(i.id) ?? [],
      comments: [],
      worklogs: [],
    }))
  );

  res.json(ListIssuesResponse.parse(result));
});

router.post("/projects/:projectId/issues", async (req, res): Promise<void> => {
  const params = CreateIssueParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateIssueBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { projectId } = params.data;
  const { sprintId, ...rest } = parsed.data;

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(issuesTable)
    .where(eq(issuesTable.projectId, projectId));
  const count = Number(countResult[0]?.count ?? 0);

  const [project] = await db
    .select({ key: sql<string>`key` })
    .from(sql`projects`)
    .where(sql`id = ${projectId}`);
  const issueKey = `${project?.key ?? "PROJ"}-${count + 1}`;

  const [issue] = await db
    .insert(issuesTable)
    .values({
      ...rest,
      targetStart: dateOnly(rest.targetStart),
      targetEnd: dateOnly(rest.targetEnd),
      projectId,
      issueKey,
    })
    .returning();

  if (sprintId) {
    await db.insert(issueSprintMappingTable).values({ issueId: issue.id, sprintId }).onConflictDoNothing();
  }

  const detail = await buildIssueDetail(issue.id);
  res.status(201).json(GetIssueResponse.parse(detail));
});

router.get("/issues/:issueId", async (req, res): Promise<void> => {
  const params = GetIssueParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const detail = await buildIssueDetail(params.data.issueId);
  if (!detail) {
    res.status(404).json({ error: "Issue not found" });
    return;
  }
  res.json(GetIssueResponse.parse(detail));
});

router.patch("/issues/:issueId", async (req, res): Promise<void> => {
  const params = UpdateIssueParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateIssueBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(issuesTable)
      .set({
        ...parsed.data,
        targetStart: dateOnly(parsed.data.targetStart),
        targetEnd: dateOnly(parsed.data.targetEnd),
        updatedAt: new Date(),
      })
      .where(eq(issuesTable.id, params.data.issueId))
      .returning();
    return row;
  });
  if (!updated) {
    res.status(404).json({ error: "Issue not found" });
    return;
  }
  const detail = await buildIssueDetail(updated.id);
  res.json(UpdateIssueResponse.parse(detail));
});

router.delete("/issues/:issueId", async (req, res): Promise<void> => {
  const params = DeleteIssueParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(issuesTable).where(eq(issuesTable.id, params.data.issueId));
  res.sendStatus(204);
});

router.patch("/issues/:issueId/sprint", async (req, res): Promise<void> => {
  const params = AssignIssueToSprintParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = AssignIssueToSprintBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { issueId } = params.data;
  const { sprintId } = parsed.data;

  await db.transaction(async (tx) => {
    await tx.delete(issueSprintMappingTable).where(eq(issueSprintMappingTable.issueId, issueId));
    if (sprintId != null) {
      await tx.insert(issueSprintMappingTable).values({ issueId, sprintId }).onConflictDoNothing();
    }
  });

  const detail = await buildIssueDetail(issueId);
  if (!detail) {
    res.status(404).json({ error: "Issue not found" });
    return;
  }
  res.json(AssignIssueToSprintResponse.parse(detail));
});

export default router;
