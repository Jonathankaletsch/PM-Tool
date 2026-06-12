import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { sql } from "drizzle-orm";
import {
  db,
  usersTable,
  projectsTable,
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
      name: "Test User",
      email: `user${Math.random().toString(36).slice(2)}@example.com`,
      role: "Developer",
      capacityPerWeekHours: 40,
      ...overrides,
    })
    .returning();
  return row.id;
}

async function seedProject(overrides: Partial<typeof projectsTable.$inferInsert> = {}): Promise<number> {
  const [row] = await db
    .insert(projectsTable)
    .values({
      name: "Test Project",
      key: `P${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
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
      name: "Sprint 1",
      startDate: null,
      endDate: null,
      status: "planned",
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
      issueKey: `KEY-${Math.random().toString(36).slice(2, 6)}`,
      type: "Task",
      status: "To Do",
      title: "Test Issue",
      ...overrides,
    })
    .returning();
  return row.id;
}

beforeEach(async () => {
  await truncateAll();
});

afterEach(async () => {
  await truncateAll();
});

describe("GET /api/projects/:projectId/issues", () => {
  it("returns an empty array when no issues exist", async () => {
    const projectId = await seedProject();
    const res = await request(app).get(`/api/projects/${projectId}/issues`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns all issues for a project", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    await seedIssue(projectId, reporterId, { title: "Issue A" });
    await seedIssue(projectId, reporterId, { title: "Issue B" });

    const res = await request(app).get(`/api/projects/${projectId}/issues`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const titles = res.body.map((i: { title: string }) => i.title);
    expect(titles).toContain("Issue A");
    expect(titles).toContain("Issue B");
  });

  it("does not return issues from another project", async () => {
    const reporterId = await seedUser();
    const projectA = await seedProject({ key: "AAA" });
    const projectB = await seedProject({ key: "BBB" });
    await seedIssue(projectA, reporterId, { title: "Issue A" });
    await seedIssue(projectB, reporterId, { title: "Issue B" });

    const res = await request(app).get(`/api/projects/${projectA}/issues`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe("Issue A");
  });

  it("filters issues by status", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    await seedIssue(projectId, reporterId, { title: "Todo", status: "To Do" });
    await seedIssue(projectId, reporterId, { title: "Done", status: "Done" });

    const res = await request(app)
      .get(`/api/projects/${projectId}/issues`)
      .query({ status: "Done" });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe("Done");
  });

  it("filters issues by sprintId and returns empty when sprint has no issues", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);
    await seedIssue(projectId, reporterId);

    const res = await request(app)
      .get(`/api/projects/${projectId}/issues`)
      .query({ sprintId });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("filters issues by sprintId and returns only mapped issues", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);
    const issueA = await seedIssue(projectId, reporterId, { title: "In Sprint" });
    await seedIssue(projectId, reporterId, { title: "Not In Sprint" });
    await db.insert(issueSprintMappingTable).values({ issueId: issueA, sprintId });

    const res = await request(app)
      .get(`/api/projects/${projectId}/issues`)
      .query({ sprintId });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe("In Sprint");
  });

  it("each issue includes sprintIds array", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);
    const issueId = await seedIssue(projectId, reporterId);
    await db.insert(issueSprintMappingTable).values({ issueId, sprintId });

    const res = await request(app).get(`/api/projects/${projectId}/issues`);
    expect(res.status).toBe(200);
    const issue = res.body.find((i: { id: number }) => i.id === issueId);
    expect(issue.sprintIds).toEqual([sprintId]);
  });
});

describe("POST /api/projects/:projectId/issues", () => {
  it("creates an issue and returns 201", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject({ key: "TST" });

    const res = await request(app)
      .post(`/api/projects/${projectId}/issues`)
      .send({ title: "New Issue", type: "Task", status: "To Do", reporterId });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("New Issue");
    expect(res.body.issueKey).toMatch(/^TST-/);
    expect(res.body.id).toBeTypeOf("number");
  });

  it("assigns to a sprint if sprintId is provided", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);

    const res = await request(app)
      .post(`/api/projects/${projectId}/issues`)
      .send({ title: "Sprint Issue", type: "Task", status: "To Do", reporterId, sprintId });
    expect(res.status).toBe(201);
    expect(res.body.sprintIds).toContain(sprintId);
  });

  it("returns 400 when required fields are missing", async () => {
    const projectId = await seedProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/issues`)
      .send({});
    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid issue type", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/issues`)
      .send({ title: "Bad", type: "NotAType", status: "To Do", reporterId });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/issues/:issueId", () => {
  it("returns the issue with full detail", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const issueId = await seedIssue(projectId, reporterId, { title: "Detail Test" });

    const res = await request(app).get(`/api/issues/${issueId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(issueId);
    expect(res.body.title).toBe("Detail Test");
    expect(Array.isArray(res.body.sprintIds)).toBe(true);
    expect(Array.isArray(res.body.comments)).toBe(true);
    expect(Array.isArray(res.body.worklogs)).toBe(true);
  });

  it("returns 404 for a non-existent issue", async () => {
    const res = await request(app).get("/api/issues/999999");
    expect(res.status).toBe(404);
  });

  it("returns 400 for a non-numeric issueId", async () => {
    const res = await request(app).get("/api/issues/not-a-number");
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/issues/:issueId", () => {
  it("updates issue fields and returns the updated issue", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const issueId = await seedIssue(projectId, reporterId, { title: "Original" });

    const res = await request(app)
      .patch(`/api/issues/${issueId}`)
      .send({ title: "Updated", status: "In Progress" });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("Updated");
    expect(res.body.status).toBe("In Progress");
  });

  it("returns 404 when the issue does not exist", async () => {
    const res = await request(app)
      .patch("/api/issues/999999")
      .send({ title: "Ghost" });
    expect(res.status).toBe(404);
  });

  it("returns 400 for an invalid status value", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const issueId = await seedIssue(projectId, reporterId);

    const res = await request(app)
      .patch(`/api/issues/${issueId}`)
      .send({ status: "NotAStatus" });
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/issues/:issueId", () => {
  it("deletes an existing issue and returns 204", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const issueId = await seedIssue(projectId, reporterId);

    const res = await request(app).delete(`/api/issues/${issueId}`);
    expect(res.status).toBe(204);

    const check = await request(app).get(`/api/issues/${issueId}`);
    expect(check.status).toBe(404);
  });

  it("returns 204 even for a non-existent issue (idempotent delete)", async () => {
    const res = await request(app).delete("/api/issues/999999");
    expect(res.status).toBe(204);
  });
});

describe("PATCH /api/issues/:issueId/sprint", () => {
  it("assigns an issue to a sprint", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);
    const issueId = await seedIssue(projectId, reporterId);

    const res = await request(app)
      .patch(`/api/issues/${issueId}/sprint`)
      .send({ sprintId });
    expect(res.status).toBe(200);
    expect(res.body.sprintIds).toContain(sprintId);
  });

  it("replaces an existing sprint assignment", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprint1 = await seedSprint(projectId, { name: "Sprint 1" });
    const sprint2 = await seedSprint(projectId, { name: "Sprint 2" });
    const issueId = await seedIssue(projectId, reporterId);

    await db.insert(issueSprintMappingTable).values({ issueId, sprintId: sprint1 });

    const res = await request(app)
      .patch(`/api/issues/${issueId}/sprint`)
      .send({ sprintId: sprint2 });
    expect(res.status).toBe(200);
    expect(res.body.sprintIds).toContain(sprint2);
    expect(res.body.sprintIds).not.toContain(sprint1);
  });

  it("removes sprint assignment when sprintId is null", async () => {
    const reporterId = await seedUser();
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);
    const issueId = await seedIssue(projectId, reporterId);

    await db.insert(issueSprintMappingTable).values({ issueId, sprintId });

    const res = await request(app)
      .patch(`/api/issues/${issueId}/sprint`)
      .send({ sprintId: null });
    expect(res.status).toBe(200);
    expect(res.body.sprintIds).toEqual([]);
  });

  it("returns 404 when the issue does not exist", async () => {
    const res = await request(app)
      .patch("/api/issues/999999/sprint")
      .send({ sprintId: null });
    expect(res.status).toBe(404);
  });

  it("returns 400 for an invalid issueId", async () => {
    const res = await request(app)
      .patch("/api/issues/bad/sprint")
      .send({ sprintId: null });
    expect(res.status).toBe(400);
  });
});
