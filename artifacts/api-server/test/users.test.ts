import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { sql } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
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

beforeEach(async () => {
  await truncateAll();
});

afterEach(async () => {
  await truncateAll();
});

describe("GET /api/users", () => {
  it("returns an empty array when no users exist", async () => {
    const res = await request(app).get("/api/users");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns all users ordered by name", async () => {
    await seedUser({ name: "Zebra Person", email: "z@example.com" });
    await seedUser({ name: "Alpha Person", email: "a@example.com" });

    const res = await request(app).get("/api/users");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].name).toBe("Alpha Person");
    expect(res.body[1].name).toBe("Zebra Person");
  });

  it("each user item has expected fields", async () => {
    await seedUser({ name: "Field User", email: "field@example.com", role: "Admin" });

    const res = await request(app).get("/api/users");
    expect(res.status).toBe(200);
    const u = res.body[0];
    expect(u.id).toBeTypeOf("number");
    expect(u.name).toBe("Field User");
    expect(u.email).toBe("field@example.com");
    expect(u.role).toBe("Admin");
    expect(u.capacityPerWeekHours).toBeTypeOf("number");
  });
});

describe("POST /api/users", () => {
  it("creates a user and returns 201", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ name: "New User", email: "new@example.com", role: "Developer" });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe("New User");
    expect(res.body.email).toBe("new@example.com");
    expect(res.body.role).toBe("Developer");
    expect(res.body.id).toBeTypeOf("number");
  });

  it("creates a user with all roles", async () => {
    for (const role of ["Admin", "PMO", "Developer"] as const) {
      const res = await request(app)
        .post("/api/users")
        .send({ name: `${role} User`, email: `${role.toLowerCase()}@example.com`, role });
      expect(res.status).toBe(201);
      expect(res.body.role).toBe(role);
    }
  });

  it("creates a user with a custom capacity", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ name: "Busy User", email: "busy@example.com", role: "Developer", capacityPerWeekHours: 20 });
    expect(res.status).toBe(201);
    expect(res.body.capacityPerWeekHours).toBe(20);
  });

  it("returns 400 when name is missing", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ email: "noname@example.com", role: "Developer" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when email is missing", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ name: "No Email", role: "Developer" });
    expect(res.status).toBe(400);
  });

  it("returns 400 when role is missing", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ name: "No Role", email: "norole@example.com" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid role value", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ name: "Bad Role", email: "bad@example.com", role: "SuperAdmin" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/users/:userId", () => {
  it("returns the user", async () => {
    const userId = await seedUser({ name: "Fetch Me", email: "fetchme@example.com", role: "PMO" });

    const res = await request(app).get(`/api/users/${userId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(userId);
    expect(res.body.name).toBe("Fetch Me");
    expect(res.body.email).toBe("fetchme@example.com");
    expect(res.body.role).toBe("PMO");
  });

  it("returns 404 for a non-existent user", async () => {
    const res = await request(app).get("/api/users/999999");
    expect(res.status).toBe(404);
  });

  it("returns 400 for a non-numeric userId", async () => {
    const res = await request(app).get("/api/users/not-a-number");
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/users/:userId", () => {
  it("updates the user name", async () => {
    const userId = await seedUser({ name: "Old Name" });

    const res = await request(app)
      .patch(`/api/users/${userId}`)
      .send({ name: "New Name" });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("New Name");
  });

  it("updates the user role", async () => {
    const userId = await seedUser({ role: "Developer" });

    const res = await request(app)
      .patch(`/api/users/${userId}`)
      .send({ role: "Admin" });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe("Admin");
  });

  it("updates the user email", async () => {
    const userId = await seedUser({ email: "old@example.com" });

    const res = await request(app)
      .patch(`/api/users/${userId}`)
      .send({ email: "new@example.com" });
    expect(res.status).toBe(200);
    expect(res.body.email).toBe("new@example.com");
  });

  it("updates capacityPerWeekHours", async () => {
    const userId = await seedUser({ capacityPerWeekHours: 40 });

    const res = await request(app)
      .patch(`/api/users/${userId}`)
      .send({ capacityPerWeekHours: 32 });
    expect(res.status).toBe(200);
    expect(res.body.capacityPerWeekHours).toBe(32);
  });

  it("returns 404 when the user does not exist", async () => {
    const res = await request(app)
      .patch("/api/users/999999")
      .send({ name: "Ghost" });
    expect(res.status).toBe(404);
  });

  it("returns 400 for an invalid role value", async () => {
    const userId = await seedUser();

    const res = await request(app)
      .patch(`/api/users/${userId}`)
      .send({ role: "NotARole" });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-numeric userId", async () => {
    const res = await request(app)
      .patch("/api/users/bad-id")
      .send({ name: "X" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/users/:userId/capacity", () => {
  it("returns capacity info for a user with no assigned issues", async () => {
    const userId = await seedUser({ capacityPerWeekHours: 40 });

    const res = await request(app)
      .get(`/api/users/${userId}/capacity`)
      .query({ startDate: "2026-01-01", endDate: "2026-01-31" });
    expect(res.status).toBe(200);
    expect(res.body.capacityHours).toBe(40);
    expect(res.body.allocatedHours).toBe(0);
    expect(res.body.remainingHours).toBe(40);
    expect(res.body.utilizationPercent).toBe(0);
    expect(res.body.status).toBe("under");
    expect(res.body.user).toBeDefined();
    expect(res.body.user.id).toBe(userId);
  });

  it("returns 404 for a non-existent user", async () => {
    const res = await request(app)
      .get("/api/users/999999/capacity")
      .query({ startDate: "2026-01-01", endDate: "2026-01-31" });
    expect(res.status).toBe(404);
  });

  it("returns 400 when date query params are missing", async () => {
    const userId = await seedUser();
    const res = await request(app).get(`/api/users/${userId}/capacity`);
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-numeric userId", async () => {
    const res = await request(app)
      .get("/api/users/bad/capacity")
      .query({ startDate: "2026-01-01", endDate: "2026-01-31" });
    expect(res.status).toBe(400);
  });
});
