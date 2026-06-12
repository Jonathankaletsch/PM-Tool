import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { sql } from "drizzle-orm";
import {
  db,
  usersTable,
  projectsTable,
  epicsTable,
  sprintsTable,
  issuesTable,
  issueSprintMappingTable,
} from "@workspace/db";
import app from "../src/app";

async function truncateAll(): Promise<void> {
  await db.execute(
    sql`TRUNCATE TABLE issue_sprint_mapping, issues, sprints, epics, projects, users RESTART IDENTITY CASCADE`,
  );
}

async function seedUser(overrides: Partial<typeof usersTable.$inferInsert> = {}): Promise<number> {
  const [row] = await db
    .insert(usersTable)
    .values({
      name: overrides.name ?? "Test User",
      email: overrides.email ?? `user${Math.random().toString(36).slice(2)}@example.com`,
      role: overrides.role ?? "Developer",
      capacityPerWeekHours: overrides.capacityPerWeekHours ?? 40,
      ...overrides,
    })
    .returning();
  return row.id;
}

async function seedProject(overrides: Partial<typeof projectsTable.$inferInsert> = {}): Promise<number> {
  const [row] = await db
    .insert(projectsTable)
    .values({
      name: overrides.name ?? "Test Project",
      key: overrides.key ?? `P${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      ...overrides,
    })
    .returning();
  return row.id;
}

async function seedSprint(
  projectId: number,
  overrides: Partial<typeof sprintsTable.$inferInsert> = {},
): Promise<number> {
  const [row] = await db
    .insert(sprintsTable)
    .values({
      projectId,
      name: overrides.name ?? "Sprint",
      startDate: overrides.startDate ?? null,
      endDate: overrides.endDate ?? null,
      status: overrides.status ?? "planned",
      ...overrides,
    })
    .returning();
  return row.id;
}

async function seedIssue(
  projectId: number,
  reporterId: number,
  overrides: Partial<typeof issuesTable.$inferInsert> = {},
): Promise<number> {
  const [row] = await db
    .insert(issuesTable)
    .values({
      projectId,
      reporterId,
      issueKey: overrides.issueKey ?? `KEY-${Math.random().toString(36).slice(2, 6)}`,
      type: overrides.type ?? "Task",
      status: overrides.status ?? "To Do",
      title: overrides.title ?? "Test Issue",
      ...overrides,
    })
    .returning();
  return row.id;
}

async function mapIssueToSprint(issueId: number, sprintId: number): Promise<void> {
  await db.insert(issueSprintMappingTable).values({ issueId, sprintId });
}

beforeEach(async () => {
  await truncateAll();
});

afterEach(async () => {
  await truncateAll();
});

describe("GET /api/dashboard/velocity", () => {
  it("returns { items: [] } when the database is empty", async () => {
    const res = await request(app).get("/api/dashboard/velocity");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [] });
  });

  it("returns sprints in chronological order (startDate asc, nulls last)", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();

    const sprintNull = await seedSprint(projectId, { name: "No Date", startDate: null });
    const sprintMar = await seedSprint(projectId, { name: "March", startDate: "2026-03-01" });
    const sprintJan = await seedSprint(projectId, { name: "January", startDate: "2026-01-01" });
    const sprintFeb = await seedSprint(projectId, { name: "February", startDate: "2026-02-01" });

    for (const sprintId of [sprintNull, sprintMar, sprintJan, sprintFeb]) {
      const issueId = await seedIssue(projectId, reporterId, { storyPoints: 1 });
      await mapIssueToSprint(issueId, sprintId);
    }

    const res = await request(app).get("/api/dashboard/velocity");
    expect(res.status).toBe(200);

    const order = res.body.items.map((i: { sprintId: number }) => i.sprintId);
    expect(order).toEqual([sprintJan, sprintFeb, sprintMar, sprintNull]);
  });

  it("computes committedPoints as the sum of all mapped points and completedPoints as the sum of Done points", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId, { name: "Mixed", startDate: "2026-01-01" });

    const done1 = await seedIssue(projectId, reporterId, { status: "Done", storyPoints: 5 });
    const done2 = await seedIssue(projectId, reporterId, { status: "Done", storyPoints: 2 });
    const inProgress = await seedIssue(projectId, reporterId, { status: "In Progress", storyPoints: 3 });
    const todo = await seedIssue(projectId, reporterId, { status: "To Do", storyPoints: 4 });

    for (const issueId of [done1, done2, inProgress, todo]) {
      await mapIssueToSprint(issueId, sprintId);
    }

    const res = await request(app).get("/api/dashboard/velocity");
    expect(res.status).toBe(200);

    const item = res.body.items.find((i: { sprintId: number }) => i.sprintId === sprintId);
    expect(item).toBeDefined();
    expect(item.committedPoints).toBe(14);
    expect(item.completedPoints).toBe(7);
  });

  it("includes sprints with no completed work as zero completedPoints", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId, { name: "No Done", startDate: "2026-01-01" });

    const todo = await seedIssue(projectId, reporterId, { status: "To Do", storyPoints: 8 });
    await mapIssueToSprint(todo, sprintId);

    const res = await request(app).get("/api/dashboard/velocity");
    const item = res.body.items.find((i: { sprintId: number }) => i.sprintId === sprintId);
    expect(item).toBeDefined();
    expect(item.committedPoints).toBe(8);
    expect(item.completedPoints).toBe(0);
  });

  it("includes sprints with no mapped issues at all as zero committed and completed", async () => {
    await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId, { name: "Empty", startDate: "2026-01-01" });

    const res = await request(app).get("/api/dashboard/velocity");
    const item = res.body.items.find((i: { sprintId: number }) => i.sprintId === sprintId);
    expect(item).toBeDefined();
    expect(item.committedPoints).toBe(0);
    expect(item.completedPoints).toBe(0);
  });

  it("filters sprints by projectId", async () => {
    const reporterId = await seedUser();
    const projectA = await seedProject({ key: "AAA" });
    const projectB = await seedProject({ key: "BBB" });
    const sprintA = await seedSprint(projectA, { name: "A", startDate: "2026-01-01" });
    const sprintB = await seedSprint(projectB, { name: "B", startDate: "2026-01-01" });

    const issueA = await seedIssue(projectA, reporterId, { status: "Done", storyPoints: 3 });
    await mapIssueToSprint(issueA, sprintA);
    const issueB = await seedIssue(projectB, reporterId, { status: "Done", storyPoints: 9 });
    await mapIssueToSprint(issueB, sprintB);

    const res = await request(app).get("/api/dashboard/velocity").query({ projectId: projectA });
    expect(res.status).toBe(200);
    const ids = res.body.items.map((i: { sprintId: number }) => i.sprintId);
    expect(ids).toEqual([sprintA]);
    expect(ids).not.toContain(sprintB);
  });
});

describe("GET /api/dashboard/summary", () => {
  it("returns aggregate counts and issue breakdowns", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    await seedSprint(projectId, { name: "Active", status: "active" });
    await seedSprint(projectId, { name: "Planned", status: "planned" });

    await seedIssue(projectId, reporterId, { type: "Bug", status: "To Do" });
    await seedIssue(projectId, reporterId, { type: "Task", status: "Done" });
    await seedIssue(projectId, reporterId, { type: "Task", status: "In Progress" });

    const res = await request(app).get("/api/dashboard/summary");
    expect(res.status).toBe(200);
    expect(res.body.totalProjects).toBe(1);
    expect(res.body.teamMembers).toBe(1);
    expect(res.body.activeSprints).toBe(1);
    expect(res.body.openIssues).toBe(2);
    expect(res.body.issuesByStatus).toMatchObject({ "To Do": 1, Done: 1, "In Progress": 1 });
    expect(res.body.issuesByType).toMatchObject({ Bug: 1, Task: 2 });
    expect(Array.isArray(res.body.recentIssues)).toBe(true);
  });

  it("returns zeroed counts and empty issue list on an empty database", async () => {
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.status).toBe(200);
    expect(res.body.totalProjects).toBe(0);
    expect(res.body.openIssues).toBe(0);
    expect(res.body.activeSprints).toBe(0);
    expect(res.body.teamMembers).toBe(0);
    expect(res.body.recentIssues).toEqual([]);
  });
});

describe("GET /api/dashboard/resource-capacity", () => {
  it("requires startDate and endDate query params", async () => {
    const res = await request(app).get("/api/dashboard/resource-capacity");
    expect(res.status).toBe(400);
  });

  it("computes allocated, remaining, utilization and status per user", async () => {
    const userId = await seedUser({ name: "Alice", capacityPerWeekHours: 40 });
    const projectId = await seedProject();

    await seedIssue(projectId, userId, { assigneeId: userId, status: "To Do", estimatedHours: 30 });
    await seedIssue(projectId, userId, { assigneeId: userId, status: "In Progress", estimatedHours: 10 });
    await seedIssue(projectId, userId, { assigneeId: userId, status: "Done", estimatedHours: 100 });

    const res = await request(app)
      .get("/api/dashboard/resource-capacity")
      .query({ startDate: "2026-01-01", endDate: "2026-01-31" });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const entry = res.body.find((r: { user: { id: number } }) => r.user.id === userId);
    expect(entry).toBeDefined();
    expect(entry.capacityHours).toBe(40);
    expect(entry.allocatedHours).toBe(40);
    expect(entry.remainingHours).toBe(0);
    expect(entry.utilizationPercent).toBe(100);
    expect(entry.status).toBe("at");
  });
});

describe("GET /api/dashboard/timeline", () => {
  it("requires startDate and endDate query params", async () => {
    const res = await request(app).get("/api/dashboard/timeline");
    expect(res.status).toBe(400);
  });

  it("returns epic and issue items with the expected shape", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    await db.insert(epicsTable).values({
      projectId,
      title: "Epic One",
      color: "#fff",
      targetStart: "2026-01-01",
      targetEnd: "2026-02-01",
      status: "planned",
    });
    await seedIssue(projectId, reporterId, { title: "Issue One" });

    const res = await request(app)
      .get("/api/dashboard/timeline")
      .query({ startDate: "2026-01-01", endDate: "2026-12-31" });

    expect(res.status).toBe(200);
    const types = res.body.items.map((i: { type: string }) => i.type);
    expect(types).toContain("epic");
    expect(types).toContain("issue");

    const epic = res.body.items.find((i: { type: string }) => i.type === "epic");
    expect(epic).toMatchObject({ title: "Epic One", startDate: "2026-01-01", endDate: "2026-02-01" });
  });

  it("returns an empty items array on an empty database", async () => {
    const res = await request(app)
      .get("/api/dashboard/timeline")
      .query({ startDate: "2026-01-01", endDate: "2026-12-31" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [] });
  });
});
