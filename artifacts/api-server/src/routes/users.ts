import { Router, type IRouter } from "express";
import { eq, sql, and } from "drizzle-orm";
import { db, usersTable, issuesTable } from "@workspace/db";
import {
  ListUsersResponse,
  CreateUserBody,
  GetUserParams,
  GetUserResponse,
  UpdateUserParams,
  UpdateUserBody,
  UpdateUserResponse,
  GetUserCapacityParams,
  GetUserCapacityQueryParams,
  GetUserCapacityResponse,
} from "@workspace/api-zod";
import { serializeDates } from "../lib/serialize";

const router: IRouter = Router();

router.get("/users", async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(usersTable.name);
  res.json(ListUsersResponse.parse(serializeDates(users)));
});

router.post("/users", async (req, res): Promise<void> => {
  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { password, ...rest } = parsed.data;
  const [user] = await db
    .insert(usersTable)
    .values({ ...rest, passwordHash: password ?? "" })
    .returning();
  res.status(201).json(GetUserResponse.parse(serializeDates(user)));
});

router.get("/users/:userId", async (req, res): Promise<void> => {
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, params.data.userId));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(GetUserResponse.parse(serializeDates(user)));
});

router.patch("/users/:userId", async (req, res): Promise<void> => {
  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [user] = await db
    .update(usersTable)
    .set(parsed.data)
    .where(eq(usersTable.id, params.data.userId))
    .returning();
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(UpdateUserResponse.parse(serializeDates(user)));
});

router.get("/users/:userId/capacity", async (req, res): Promise<void> => {
  const params = GetUserCapacityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const query = GetUserCapacityQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, params.data.userId));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const result = await db
    .select({ total: sql<number>`coalesce(sum(${issuesTable.estimatedHours}), 0)` })
    .from(issuesTable)
    .where(
      and(
        eq(issuesTable.assigneeId, user.id),
        sql`${issuesTable.status} != 'Done'`
      )
    );
  const allocatedHours = Number(result[0]?.total ?? 0);
  const capacityHours = user.capacityPerWeekHours;
  const remainingHours = capacityHours - allocatedHours;
  const utilizationPercent = capacityHours > 0 ? Math.round((allocatedHours / capacityHours) * 100) : 0;
  const status = utilizationPercent > 100 ? "over" : utilizationPercent >= 90 ? "at" : "under";

  res.json(
    GetUserCapacityResponse.parse({
      user: serializeDates(user),
      capacityHours,
      allocatedHours,
      remainingHours,
      utilizationPercent,
      status,
    })
  );
});

export default router;
