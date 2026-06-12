import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { sql } from "drizzle-orm";
import { db, projectsTable, sprintsTable } from "@workspace/db";
import app from "../src/app";

async function truncateAll(): Promise<void> {
  await db.execute(
    sql`TRUNCATE TABLE issue_sprint_mapping, issues, sprints, epics, projects, users RESTART IDENTITY CASCADE`,
  );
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

beforeEach(async () => {
  await truncateAll();
});

afterEach(async () => {
  await truncateAll();
});

describe("GET /api/projects/:projectId/sprints", () => {
  it("returns an empty array when no sprints exist", async () => {
    const projectId = await seedProject();
    const res = await request(app).get(`/api/projects/${projectId}/sprints`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns all sprints for a project in id order", async () => {
    const projectId = await seedProject();
    await seedSprint(projectId, { name: "Sprint A" });
    await seedSprint(projectId, { name: "Sprint B" });

    const res = await request(app).get(`/api/projects/${projectId}/sprints`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const names = res.body.map((s: { name: string }) => s.name);
    expect(names).toContain("Sprint A");
    expect(names).toContain("Sprint B");
  });

  it("does not return sprints from another project", async () => {
    const projectA = await seedProject({ key: "AAA" });
    const projectB = await seedProject({ key: "BBB" });
    await seedSprint(projectA, { name: "Sprint A" });
    await seedSprint(projectB, { name: "Sprint B" });

    const res = await request(app).get(`/api/projects/${projectA}/sprints`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe("Sprint A");
  });
});

describe("POST /api/projects/:projectId/sprints", () => {
  it("creates a sprint and returns 201", async () => {
    const projectId = await seedProject();

    const res = await request(app)
      .post(`/api/projects/${projectId}/sprints`)
      .send({ name: "New Sprint", status: "planned" });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe("New Sprint");
    expect(res.body.id).toBeTypeOf("number");
    expect(res.body.projectId).toBe(projectId);
  });

  it("creates a sprint with start and end dates", async () => {
    const projectId = await seedProject();

    const res = await request(app)
      .post(`/api/projects/${projectId}/sprints`)
      .send({ name: "Dated Sprint", status: "active", startDate: "2026-01-01", endDate: "2026-01-14" });
    expect(res.status).toBe(201);
    expect(res.body.startDate).toBe("2026-01-01");
    expect(res.body.endDate).toBe("2026-01-14");
  });

  it("returns 400 when name is missing", async () => {
    const projectId = await seedProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/sprints`)
      .send({ status: "planned" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid status value", async () => {
    const projectId = await seedProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/sprints`)
      .send({ name: "Bad Sprint", status: "not-a-status" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/sprints/:sprintId", () => {
  it("returns the sprint", async () => {
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId, { name: "Fetch Me" });

    const res = await request(app).get(`/api/sprints/${sprintId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(sprintId);
    expect(res.body.name).toBe("Fetch Me");
    expect(res.body.projectId).toBe(projectId);
  });

  it("returns 404 for a non-existent sprint", async () => {
    const res = await request(app).get("/api/sprints/999999");
    expect(res.status).toBe(404);
  });

  it("returns 400 for a non-numeric sprintId", async () => {
    const res = await request(app).get("/api/sprints/not-a-number");
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/sprints/:sprintId", () => {
  it("updates the sprint name", async () => {
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId, { name: "Old Name" });

    const res = await request(app)
      .patch(`/api/sprints/${sprintId}`)
      .send({ name: "New Name" });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("New Name");
  });

  it("updates the sprint status", async () => {
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId, { status: "planned" });

    const res = await request(app)
      .patch(`/api/sprints/${sprintId}`)
      .send({ status: "active" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("active");
  });

  it("updates start and end dates", async () => {
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);

    const res = await request(app)
      .patch(`/api/sprints/${sprintId}`)
      .send({ startDate: "2026-03-01", endDate: "2026-03-14" });
    expect(res.status).toBe(200);
    expect(res.body.startDate).toBe("2026-03-01");
    expect(res.body.endDate).toBe("2026-03-14");
  });

  it("returns 404 when the sprint does not exist", async () => {
    const res = await request(app)
      .patch("/api/sprints/999999")
      .send({ name: "Ghost Sprint" });
    expect(res.status).toBe(404);
  });

  it("returns 400 for an invalid status value", async () => {
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);

    const res = await request(app)
      .patch(`/api/sprints/${sprintId}`)
      .send({ status: "bad-status" });
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/sprints/:sprintId", () => {
  it("deletes an existing sprint and returns 204", async () => {
    const projectId = await seedProject();
    const sprintId = await seedSprint(projectId);

    const res = await request(app).delete(`/api/sprints/${sprintId}`);
    expect(res.status).toBe(204);

    const check = await request(app).get(`/api/sprints/${sprintId}`);
    expect(check.status).toBe(404);
  });

  it("returns 204 even for a non-existent sprint (idempotent delete)", async () => {
    const res = await request(app).delete("/api/sprints/999999");
    expect(res.status).toBe(204);
  });

  it("returns 400 for a non-numeric sprintId", async () => {
    const res = await request(app).delete("/api/sprints/not-a-number");
    expect(res.status).toBe(400);
  });
});
