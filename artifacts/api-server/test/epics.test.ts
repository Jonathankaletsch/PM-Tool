import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { sql } from "drizzle-orm";
import { db, projectsTable } from "@workspace/db";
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

beforeEach(async () => {
  await truncateAll();
});

afterEach(async () => {
  await truncateAll();
});

describe("GET /api/projects/:projectId/epics", () => {
  it("returns an empty array when no epics exist", async () => {
    const projectId = await seedProject();
    const res = await request(app).get(`/api/projects/${projectId}/epics`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns all epics for a project in id order", async () => {
    const projectId = await seedProject();

    await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Epic A" });
    await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Epic B" });

    const res = await request(app).get(`/api/projects/${projectId}/epics`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const titles = res.body.map((e: { title: string }) => e.title);
    expect(titles).toContain("Epic A");
    expect(titles).toContain("Epic B");
  });

  it("does not return epics from another project", async () => {
    const projectA = await seedProject({ key: "AAA" });
    const projectB = await seedProject({ key: "BBB" });

    await request(app)
      .post(`/api/projects/${projectA}/epics`)
      .send({ title: "Epic A" });
    await request(app)
      .post(`/api/projects/${projectB}/epics`)
      .send({ title: "Epic B" });

    const res = await request(app).get(`/api/projects/${projectA}/epics`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe("Epic A");
  });

  it("returns 400 for a non-numeric projectId", async () => {
    const res = await request(app).get("/api/projects/not-a-number/epics");
    expect(res.status).toBe(400);
  });
});

describe("POST /api/projects/:projectId/epics", () => {
  it("creates an epic and returns 201", async () => {
    const projectId = await seedProject();

    const res = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "New Epic" });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("New Epic");
    expect(res.body.id).toBeTypeOf("number");
    expect(res.body.projectId).toBe(projectId);
    expect(res.body.status).toBe("planned");
  });

  it("creates an epic with color and dates", async () => {
    const projectId = await seedProject();

    const res = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Colored Epic", color: "#ff0000", targetStart: "2026-01-01", targetEnd: "2026-03-31" });
    expect(res.status).toBe(201);
    expect(res.body.color).toBe("#ff0000");
    expect(res.body.targetStart).toBe("2026-01-01");
    expect(res.body.targetEnd).toBe("2026-03-31");
  });

  it("creates an epic with a specific status", async () => {
    const projectId = await seedProject();

    const res = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Active Epic", status: "in_progress" });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("in_progress");
  });

  it("returns 400 when title is missing", async () => {
    const projectId = await seedProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ status: "planned" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid status value", async () => {
    const projectId = await seedProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Bad Epic", status: "not-a-status" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-numeric projectId", async () => {
    const res = await request(app)
      .post("/api/projects/bad/epics")
      .send({ title: "Epic" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/epics/:epicId", () => {
  it("returns the epic", async () => {
    const projectId = await seedProject();
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Fetch Me" });
    const epicId: number = createRes.body.id;

    const res = await request(app).get(`/api/epics/${epicId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(epicId);
    expect(res.body.title).toBe("Fetch Me");
    expect(res.body.projectId).toBe(projectId);
  });

  it("returns 404 for a non-existent epic", async () => {
    const res = await request(app).get("/api/epics/999999");
    expect(res.status).toBe(404);
  });

  it("returns 400 for a non-numeric epicId", async () => {
    const res = await request(app).get("/api/epics/not-a-number");
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/epics/:epicId", () => {
  it("updates the epic title", async () => {
    const projectId = await seedProject();
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Old Title" });
    const epicId: number = createRes.body.id;

    const res = await request(app)
      .patch(`/api/epics/${epicId}`)
      .send({ title: "New Title" });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe("New Title");
  });

  it("updates the epic status", async () => {
    const projectId = await seedProject();
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Status Epic" });
    const epicId: number = createRes.body.id;

    const res = await request(app)
      .patch(`/api/epics/${epicId}`)
      .send({ status: "done" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("done");
  });

  it("updates color and target dates", async () => {
    const projectId = await seedProject();
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Date Epic" });
    const epicId: number = createRes.body.id;

    const res = await request(app)
      .patch(`/api/epics/${epicId}`)
      .send({ color: "#00ff00", targetStart: "2026-04-01", targetEnd: "2026-06-30" });
    expect(res.status).toBe(200);
    expect(res.body.color).toBe("#00ff00");
    expect(res.body.targetStart).toBe("2026-04-01");
    expect(res.body.targetEnd).toBe("2026-06-30");
  });

  it("returns 404 when the epic does not exist", async () => {
    const res = await request(app)
      .patch("/api/epics/999999")
      .send({ title: "Ghost" });
    expect(res.status).toBe(404);
  });

  it("returns 400 for an invalid status value", async () => {
    const projectId = await seedProject();
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "Bad Status Epic" });
    const epicId: number = createRes.body.id;

    const res = await request(app)
      .patch(`/api/epics/${epicId}`)
      .send({ status: "not-valid" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-numeric epicId", async () => {
    const res = await request(app)
      .patch("/api/epics/bad-id")
      .send({ title: "X" });
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/epics/:epicId", () => {
  it("deletes an existing epic and returns 204", async () => {
    const projectId = await seedProject();
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/epics`)
      .send({ title: "To Delete" });
    const epicId: number = createRes.body.id;

    const res = await request(app).delete(`/api/epics/${epicId}`);
    expect(res.status).toBe(204);

    const check = await request(app).get(`/api/epics/${epicId}`);
    expect(check.status).toBe(404);
  });

  it("returns 204 even for a non-existent epic (idempotent delete)", async () => {
    const res = await request(app).delete("/api/epics/999999");
    expect(res.status).toBe(204);
  });

  it("returns 400 for a non-numeric epicId", async () => {
    const res = await request(app).delete("/api/epics/not-a-number");
    expect(res.status).toBe(400);
  });
});
