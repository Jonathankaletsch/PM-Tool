import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, worklogsTable, usersTable } from "@workspace/db";
import {
  ListWorklogsParams,
  ListWorklogsResponse,
  CreateWorklogParams,
  CreateWorklogBody,
  DeleteWorklogParams,
} from "@workspace/api-zod";
import { serializeDates, nullifyIfEmpty, dateOnly } from "../lib/serialize";

const router: IRouter = Router();

const worklogWithUserSelect = {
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
};

router.get("/issues/:issueId/worklogs", async (req, res): Promise<void> => {
  const params = ListWorklogsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const worklogs = await db
    .select(worklogWithUserSelect)
    .from(worklogsTable)
    .leftJoin(usersTable, eq(worklogsTable.userId, usersTable.id))
    .where(eq(worklogsTable.issueId, params.data.issueId))
    .orderBy(worklogsTable.logDate);
  const result = serializeDates(worklogs.map((w) => ({ ...w, user: nullifyIfEmpty(w.user) })));
  res.json(ListWorklogsResponse.parse(result));
});

router.post("/issues/:issueId/worklogs", async (req, res): Promise<void> => {
  const params = CreateWorklogParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateWorklogBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [worklog] = await db
    .insert(worklogsTable)
    .values({ ...parsed.data, logDate: dateOnly(parsed.data.logDate)!, issueId: params.data.issueId })
    .returning();

  const [withUser] = await db
    .select(worklogWithUserSelect)
    .from(worklogsTable)
    .leftJoin(usersTable, eq(worklogsTable.userId, usersTable.id))
    .where(eq(worklogsTable.id, worklog.id));

  res.status(201).json(serializeDates({ ...withUser, user: nullifyIfEmpty(withUser?.user) }));
});

router.delete("/worklogs/:worklogId", async (req, res): Promise<void> => {
  const params = DeleteWorklogParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(worklogsTable).where(eq(worklogsTable.id, params.data.worklogId));
  res.sendStatus(204);
});

export default router;
