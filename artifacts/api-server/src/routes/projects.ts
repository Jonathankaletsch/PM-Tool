import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, projectsTable, usersTable, issuesTable } from "@workspace/db";
import {
  ListProjectsResponse,
  CreateProjectBody,
  GetProjectParams,
  GetProjectResponse,
  UpdateProjectParams,
  UpdateProjectBody,
  UpdateProjectResponse,
  DeleteProjectParams,
  GetProjectStatsParams,
  GetProjectStatsResponse,
} from "@workspace/api-zod";
import { serializeDates, nullifyIfEmpty } from "../lib/serialize";

const router: IRouter = Router();

async function fetchProjectWithLead(projectId: number) {
  const [p] = await db
    .select({
      id: projectsTable.id,
      name: projectsTable.name,
      key: projectsTable.key,
      leadId: projectsTable.leadId,
      status: projectsTable.status,
      createdAt: projectsTable.createdAt,
      lead: {
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        capacityPerWeekHours: usersTable.capacityPerWeekHours,
        avatarUrl: usersTable.avatarUrl,
        createdAt: usersTable.createdAt,
      },
    })
    .from(projectsTable)
    .leftJoin(usersTable, eq(projectsTable.leadId, usersTable.id))
    .where(eq(projectsTable.id, projectId));
  if (!p) return null;
  return serializeDates({ ...p, lead: nullifyIfEmpty(p.lead) });
}

router.get("/projects", async (_req, res): Promise<void> => {
  const projects = await db
    .select({
      id: projectsTable.id,
      name: projectsTable.name,
      key: projectsTable.key,
      leadId: projectsTable.leadId,
      status: projectsTable.status,
      createdAt: projectsTable.createdAt,
      lead: {
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        capacityPerWeekHours: usersTable.capacityPerWeekHours,
        avatarUrl: usersTable.avatarUrl,
        createdAt: usersTable.createdAt,
      },
    })
    .from(projectsTable)
    .leftJoin(usersTable, eq(projectsTable.leadId, usersTable.id))
    .orderBy(projectsTable.name);
  const result = serializeDates(projects.map((p) => ({ ...p, lead: nullifyIfEmpty(p.lead) })));
  res.json(ListProjectsResponse.parse(result));
});

router.post("/projects", async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [project] = await db.insert(projectsTable).values(parsed.data).returning();
  const full = await fetchProjectWithLead(project.id);
  if (!full) {
    res.status(500).json({ error: "Failed to retrieve created project" });
    return;
  }
  res.status(201).json(GetProjectResponse.parse(full));
});

router.get("/projects/:projectId", async (req, res): Promise<void> => {
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const project = await fetchProjectWithLead(params.data.projectId);
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  res.json(GetProjectResponse.parse(project));
});

router.patch("/projects/:projectId", async (req, res): Promise<void> => {
  const params = UpdateProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await db.update(projectsTable).set(parsed.data).where(eq(projectsTable.id, params.data.projectId));
  const project = await fetchProjectWithLead(params.data.projectId);
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  res.json(UpdateProjectResponse.parse(project));
});

router.delete("/projects/:projectId", async (req, res): Promise<void> => {
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(projectsTable).where(eq(projectsTable.id, params.data.projectId));
  res.sendStatus(204);
});

router.get("/projects/:projectId/stats", async (req, res): Promise<void> => {
  const params = GetProjectStatsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const pid = params.data.projectId;
  const issues = await db
    .select()
    .from(issuesTable)
    .where(eq(issuesTable.projectId, pid));

  const totalIssues = issues.length;
  const completedIssues = issues.filter((i) => i.status === "Done").length;
  const totalStoryPoints = issues.reduce((s, i) => s + (i.storyPoints ?? 0), 0);
  const completedStoryPoints = issues
    .filter((i) => i.status === "Done")
    .reduce((s, i) => s + (i.storyPoints ?? 0), 0);

  const issueCounts: Record<string, number> = {};
  for (const issue of issues) {
    issueCounts[issue.status] = (issueCounts[issue.status] ?? 0) + 1;
  }

  res.json(
    GetProjectStatsResponse.parse({
      projectId: pid,
      totalIssues,
      completedIssues,
      totalStoryPoints,
      completedStoryPoints,
      issueCounts,
      sprintVelocity: null,
    })
  );
});

export default router;
