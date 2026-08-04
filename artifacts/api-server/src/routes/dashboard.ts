import { Router, type IRouter } from "express";
import { eq, sql, and, inArray } from "drizzle-orm";
import {
  db,
  usersTable,
  projectsTable,
  issuesTable,
  sprintsTable,
  epicsTable,
  issueSprintMappingTable,
} from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetDashboardSummaryQueryParams,
  GetResourceCapacityQueryParams,
  GetResourceCapacityResponse,
  GetTimelineQueryParams,
  GetTimelineResponse,
  GetVelocityQueryParams,
  GetVelocityResponse,
} from "@workspace/api-zod";
import { serializeDates, nullifyIfEmpty, dateOnly } from "../lib/serialize";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const query = GetDashboardSummaryQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const startDate = dateOnly(query.data.startDate);
  const endDate = dateOnly(query.data.endDate);
  const issueRange = startDate && endDate
    ? sql`coalesce(${issuesTable.targetStart}, ${issuesTable.createdAt}::date) <= ${endDate}
      and coalesce(${issuesTable.targetEnd}, ${issuesTable.updatedAt}::date) >= ${startDate}`
    : undefined;
  const issueFilter = issueRange ? [issueRange] : [];
  const projectCountQuery = db
    .select({ count: sql<number>`count(distinct ${issuesTable.projectId})` })
    .from(issuesTable)
    .where(and(...issueFilter));
  const [totalProjects] = startDate && endDate
    ? await projectCountQuery
    : await db.select({ count: sql<number>`count(*)` }).from(projectsTable);
  const [openIssues] = await db
    .select({ count: sql<number>`count(*)` })
    .from(issuesTable)
    .where(and(sql`${issuesTable.status} != 'Done'`, ...issueFilter));
  const sprintFilter = startDate && endDate
    ? sql`coalesce(${sprintsTable.startDate}, ${startDate}) <= ${endDate}
      and coalesce(${sprintsTable.endDate}, ${endDate}) >= ${startDate}`
    : undefined;
  const [activeSprints] = await db
    .select({ count: sql<number>`count(*)` })
    .from(sprintsTable)
    .where(and(eq(sprintsTable.status, "active"), ...(sprintFilter ? [sprintFilter] : [])));
  const [teamMembers] = await db.select({ count: sql<number>`count(*)` }).from(usersTable);

  const issues = await db
    .select()
    .from(issuesTable)
    .where(and(...issueFilter))
    .orderBy(issuesTable.createdAt)
    .limit(100);
  const issuesByStatus: Record<string, number> = {};
  const issuesByType: Record<string, number> = {};
  for (const issue of issues) {
    issuesByStatus[issue.status] = (issuesByStatus[issue.status] ?? 0) + 1;
    issuesByType[issue.type] = (issuesByType[issue.type] ?? 0) + 1;
  }

  const recentIssues = await db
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
    .where(and(...issueFilter))
    .orderBy(sql`${issuesTable.updatedAt} desc`)
    .limit(10);

  const issueIds = recentIssues.map((i) => i.id);
  let sprintLinks: { issueId: number; sprintId: number }[] = [];
  if (issueIds.length > 0) {
    sprintLinks = await db
      .select({ issueId: issueSprintMappingTable.issueId, sprintId: issueSprintMappingTable.sprintId })
      .from(issueSprintMappingTable)
      .where(inArray(issueSprintMappingTable.issueId, issueIds));
  }
  const sprintMap = new Map<number, number[]>();
  for (const link of sprintLinks) {
    const arr = sprintMap.get(link.issueId) ?? [];
    arr.push(link.sprintId);
    sprintMap.set(link.issueId, arr);
  }

  const payload = serializeDates({
    totalProjects: Number(totalProjects.count),
    openIssues: Number(openIssues.count),
    activeSprints: Number(activeSprints.count),
    teamMembers: Number(teamMembers.count),
    issuesByStatus,
    issuesByType,
    recentIssues: recentIssues.map((i) => ({
      ...i,
      assignee: nullifyIfEmpty(i.assignee),
      reporter: nullifyIfEmpty(i.reporter),
      epic: nullifyIfEmpty(i.epic),
      sprintIds: sprintMap.get(i.id) ?? [],
      comments: [],
      worklogs: [],
    })),
  });

  res.json(GetDashboardSummaryResponse.parse(payload));
});

router.get("/dashboard/resource-capacity", async (req, res): Promise<void> => {
  const query = GetResourceCapacityQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const users = await db.select().from(usersTable).orderBy(usersTable.name);
  const capacityStart = dateOnly(query.data.startDate)!;
  const capacityEnd = dateOnly(query.data.endDate)!;

  const capacities = await Promise.all(
    users.map(async (user) => {
      const result = await db
        .select({ total: sql<number>`coalesce(sum(${issuesTable.estimatedHours}), 0)` })
        .from(issuesTable)
        .where(
          and(
            eq(issuesTable.assigneeId, user.id),
            sql`${issuesTable.status} != 'Done'`,
            sql`(
              (${issuesTable.targetStart} is null and ${issuesTable.targetEnd} is null)
              or (
                coalesce(${issuesTable.targetStart}, ${issuesTable.createdAt}::date) <= ${capacityEnd}
                and coalesce(${issuesTable.targetEnd}, ${issuesTable.updatedAt}::date) >= ${capacityStart}
              )
            )`
          )
        );
      const allocatedHours = Number(result[0]?.total ?? 0);
      const capacityHours = user.capacityPerWeekHours;
      const remainingHours = capacityHours - allocatedHours;
      const utilizationPercent = capacityHours > 0 ? Math.round((allocatedHours / capacityHours) * 100) : 0;
      const status: "under" | "at" | "over" =
        utilizationPercent > 100 ? "over" : utilizationPercent >= 90 ? "at" : "under";
      return { user: serializeDates(user), capacityHours, allocatedHours, remainingHours, utilizationPercent, status };
    })
  );

  res.json(GetResourceCapacityResponse.parse(capacities));
});

router.get("/dashboard/timeline", async (req, res): Promise<void> => {
  const query = GetTimelineQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { projectId } = query.data;
  const rangeStart = dateOnly(query.data.startDate)!;
  const rangeEnd = dateOnly(query.data.endDate)!;
  const epicConditions = [
    ...(projectId ? [eq(epicsTable.projectId, projectId)] : []),
    sql`(${epicsTable.targetStart} is null or ${epicsTable.targetStart} <= ${rangeEnd})
      and (${epicsTable.targetEnd} is null or ${epicsTable.targetEnd} >= ${rangeStart})`,
  ];
  const epics = await db
    .select()
    .from(epicsTable)
    .where(and(...epicConditions))
    .orderBy(epicsTable.targetStart);

  const epicItems = epics.map((e) => ({
    id: e.id,
    type: "epic" as const,
    title: e.title,
    color: e.color,
    startDate: e.targetStart,
    endDate: e.targetEnd,
    status: e.status,
    epicId: null,
    assignee: null,
  }));

  const issueConditions = [
    ...(projectId ? [eq(issuesTable.projectId, projectId)] : []),
    sql`coalesce(${issuesTable.targetStart}, ${issuesTable.createdAt}::date) <= ${rangeEnd}
      and coalesce(${issuesTable.targetEnd}, ${issuesTable.updatedAt}::date) >= ${rangeStart}`,
  ];
  const issuesWithAssignee = await db
    .select({
      id: issuesTable.id,
      title: issuesTable.title,
      epicId: issuesTable.epicId,
      status: issuesTable.status,
      createdAt: issuesTable.createdAt,
      updatedAt: issuesTable.updatedAt,
      targetStart: issuesTable.targetStart,
      targetEnd: issuesTable.targetEnd,
      assignee: {
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        capacityPerWeekHours: usersTable.capacityPerWeekHours,
        avatarUrl: usersTable.avatarUrl,
        createdAt: usersTable.createdAt,
      },
    })
    .from(issuesTable)
    .leftJoin(usersTable, eq(issuesTable.assigneeId, usersTable.id))
    .where(and(...issueConditions))
    .orderBy(issuesTable.createdAt)
    .limit(200);

  const issueItems = serializeDates(
    issuesWithAssignee.map((i) => ({
      id: i.id,
      type: "issue" as const,
      title: i.title,
      color: null,
       startDate: i.targetStart ?? (i.createdAt ? new Date(i.createdAt).toISOString().substring(0, 10) : null),
       endDate: i.targetEnd ?? (i.updatedAt ? new Date(i.updatedAt).toISOString().substring(0, 10) : null),
      status: i.status,
      epicId: i.epicId,
      assignee: nullifyIfEmpty(i.assignee),
    }))
  );

  res.json(GetTimelineResponse.parse({ items: [...epicItems, ...issueItems] }));
});

router.get("/dashboard/velocity", async (req, res): Promise<void> => {
  const query = GetVelocityQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { projectId } = query.data;
  const sprintConditions = projectId ? [eq(sprintsTable.projectId, projectId)] : [];
  const sprints = await db
    .select()
    .from(sprintsTable)
    .where(and(...sprintConditions))
    .orderBy(sql`${sprintsTable.startDate} asc nulls last`, sprintsTable.id);

  const rows = await db
    .select({
      sprintId: issueSprintMappingTable.sprintId,
      committedPoints: sql<number>`coalesce(sum(${issuesTable.storyPoints}), 0)`,
      completedPoints: sql<number>`coalesce(sum(${issuesTable.storyPoints}) filter (where ${issuesTable.status} = 'Done'), 0)`,
    })
    .from(issueSprintMappingTable)
    .innerJoin(issuesTable, eq(issueSprintMappingTable.issueId, issuesTable.id))
    .groupBy(issueSprintMappingTable.sprintId);

  const pointsBySprint = new Map<number, { committedPoints: number; completedPoints: number }>();
  for (const row of rows) {
    pointsBySprint.set(row.sprintId, {
      committedPoints: Number(row.committedPoints),
      completedPoints: Number(row.completedPoints),
    });
  }

  const items = sprints.map((s) => {
    const points = pointsBySprint.get(s.id);
    return {
      sprintId: s.id,
      sprintName: s.name,
      startDate: s.startDate,
      endDate: s.endDate,
      status: s.status,
      committedPoints: points?.committedPoints ?? 0,
      completedPoints: points?.completedPoints ?? 0,
    };
  });

  res.json(GetVelocityResponse.parse({ items }));
});

export default router;
