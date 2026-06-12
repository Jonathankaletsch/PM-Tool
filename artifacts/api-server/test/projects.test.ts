import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { sql } from "drizzle-orm";
import { db, projectsTable, usersTable } from "@workspace/db";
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

beforeEach(async () => {
  await truncateAll();
});

afterEach(async () => {
  await truncateAll();
});

describe("GET /api/projects", () => {
  it("returns an empty array when no projects exist", async () => {
    const res = await request(app).get("/api/projects");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns all projects ordered by name", async () => {
    await seedProject({ name: "Zebra Project", key: "ZEB" });
    await seedProject({ name: "Alpha Project", key: "ALP" });

    const res = await request(app).get("/api/projects");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].name).toBe("Alpha Project");
    expect(res.body[1].name).toBe("Zebra Project");
  });

  it("each project item has expected fields", async () => {
    await seedProject({ name: "My Project", key: "MYP" });

    const res = await request(app).get("/api/projects");
    expect(res.status).toBe(200);
    const p = res.body[0];
    expect(p.id).toBeTypeOf("number");
    expect(p.name).toBe("My Project");
    expect(p.key).toBe("MYP");
    expect(p.status).toBeDefined();
  });
});

describe("POST /api/projects", () => {
  it("creates a project and returns 201", async () => {
    const res = await request(app)
      .post("/api/projects")
      .send({ name: "New Project", key: "NEW" });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe("New Project");
    expect(res.body.key).toBe("NEW");
    expect(res.body.id).toBeTypeOf("number");
  });

  it("creates a project with a lead", async () => {
    const leadId = await seedUser({ name: "Lead Person" });

    const res = await request(app)
      .post("/api/projects")
      .send({ name: "Led Project", key: "LED", leadId });
    expect(res.status).toBe(201);
    expect(res.body.leadId).toBe(leadId);
    expect(res.body.lead).not.toBeNull();
    expect(res.body.lead.name).toBe("Lead Person");
  });

  it("creates a project with a specific status", async () => {
    const res = await request(app)
      .post("/api/projects")
      .send({ name: "Planning Project", key: "PLN", status: "planning" });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("planning");
  });

  it("returns 400 when name is missing", async () => {
    const res = await request(app)
      .post("/api/projects")
      .send({ key: "BAD" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when key is missing", async () => {
    const res = await request(app)
      .post("/api/projects")
      .send({ name: "No Key Project" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid status value", async () => {
    const res = await request(app)
      .post("/api/projects")
      .send({ name: "Bad Status", key: "BAD", status: "not-a-status" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/projects/:projectId", () => {
  it("returns the project with its fields", async () => {
    const projectId = await seedProject({ name: "Fetch Me", key: "FCH" });

    const res = await request(app).get(`/api/projects/${projectId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(projectId);
    expect(res.body.name).toBe("Fetch Me");
    expect(res.body.key).toBe("FCH");
  });

  it("returns the project with lead when one is assigned", async () => {
    const leadId = await seedUser({ name: "The Lead" });
    const projectId = await seedProject({ key: "LEAD", leadId });

    const res = await request(app).get(`/api/projects/${projectId}`);
    expect(res.status).toBe(200);
    expect(res.body.leadId).toBe(leadId);
    expect(res.body.lead).not.toBeNull();
    expect(res.body.lead.name).toBe("The Lead");
  });

  it("returns lead as null when no lead is assigned", async () => {
    const projectId = await seedProject({ key: "NOLEAD" });

    const res = await request(app).get(`/api/projects/${projectId}`);
    expect(res.status).toBe(200);
    expect(res.body.lead).toBeNull();
  });

  it("returns 404 for a non-existent project", async () => {
    const res = await request(app).get("/api/projects/999999");
    expect(res.status).toBe(404);
  });

  it("returns 400 for a non-numeric projectId", async () => {
    const res = await request(app).get("/api/projects/not-a-number");
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/projects/:projectId", () => {
  it("updates the project name", async () => {
    const projectId = await seedProject({ name: "Old Name", key: "OLD" });

    const res = await request(app)
      .patch(`/api/projects/${projectId}`)
      .send({ name: "New Name" });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("New Name");
  });

  it("updates the project status", async () => {
    const projectId = await seedProject({ key: "STS" });

    const res = await request(app)
      .patch(`/api/projects/${projectId}`)
      .send({ status: "archived" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("archived");
  });

  it("assigns a lead to the project", async () => {
    const leadId = await seedUser({ name: "New Lead" });
    const projectId = await seedProject({ key: "LDU" });

    const res = await request(app)
      .patch(`/api/projects/${projectId}`)
      .send({ leadId });
    expect(res.status).toBe(200);
    expect(res.body.leadId).toBe(leadId);
    expect(res.body.lead.name).toBe("New Lead");
  });

  it("returns 404 when the project does not exist", async () => {
    const res = await request(app)
      .patch("/api/projects/999999")
      .send({ name: "Ghost" });
    expect(res.status).toBe(404);
  });

  it("returns 400 for an invalid status value", async () => {
    const projectId = await seedProject({ key: "BSTS" });

    const res = await request(app)
      .patch(`/api/projects/${projectId}`)
      .send({ status: "not-valid" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-numeric projectId", async () => {
    const res = await request(app)
      .patch("/api/projects/bad-id")
      .send({ name: "X" });
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/projects/:projectId", () => {
  it("deletes an existing project and returns 204", async () => {
    const projectId = await seedProject({ key: "DEL" });

    const res = await request(app).delete(`/api/projects/${projectId}`);
    expect(res.status).toBe(204);

    const check = await request(app).get(`/api/projects/${projectId}`);
    expect(check.status).toBe(404);
  });

  it("returns 204 even for a non-existent project (idempotent delete)", async () => {
    const res = await request(app).delete("/api/projects/999999");
    expect(res.status).toBe(204);
  });

  it("returns 400 for a non-numeric projectId", async () => {
    const res = await request(app).delete("/api/projects/not-a-number");
    expect(res.status).toBe(400);
  });
});

describe("GET /api/projects/:projectId/stats", () => {
  it("returns zero stats when the project has no issues", async () => {
    const projectId = await seedProject({ key: "STT" });

    const res = await request(app).get(`/api/projects/${projectId}/stats`);
    expect(res.status).toBe(200);
    expect(res.body.projectId).toBe(projectId);
    expect(res.body.totalIssues).toBe(0);
    expect(res.body.completedIssues).toBe(0);
    expect(res.body.totalStoryPoints).toBe(0);
  });

  it("returns 400 for a non-numeric projectId", async () => {
    const res = await request(app).get("/api/projects/bad/stats");
    expect(res.status).toBe(400);
  });
});
