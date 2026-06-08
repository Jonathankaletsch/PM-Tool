import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, sprintsTable } from "@workspace/db";
import {
  ListSprintsParams,
  ListSprintsResponse,
  CreateSprintParams,
  CreateSprintBody,
  GetSprintParams,
  GetSprintResponse,
  UpdateSprintParams,
  UpdateSprintBody,
  UpdateSprintResponse,
  DeleteSprintParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/projects/:projectId/sprints", async (req, res): Promise<void> => {
  const params = ListSprintsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const sprints = await db
    .select()
    .from(sprintsTable)
    .where(eq(sprintsTable.projectId, params.data.projectId))
    .orderBy(sprintsTable.id);
  res.json(ListSprintsResponse.parse(sprints));
});

router.post("/projects/:projectId/sprints", async (req, res): Promise<void> => {
  const params = CreateSprintParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateSprintBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [sprint] = await db
    .insert(sprintsTable)
    .values({ ...parsed.data, projectId: params.data.projectId })
    .returning();
  res.status(201).json(GetSprintResponse.parse(sprint));
});

router.get("/sprints/:sprintId", async (req, res): Promise<void> => {
  const params = GetSprintParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [sprint] = await db
    .select()
    .from(sprintsTable)
    .where(eq(sprintsTable.id, params.data.sprintId));
  if (!sprint) {
    res.status(404).json({ error: "Sprint not found" });
    return;
  }
  res.json(GetSprintResponse.parse(sprint));
});

router.patch("/sprints/:sprintId", async (req, res): Promise<void> => {
  const params = UpdateSprintParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateSprintBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [sprint] = await db
    .update(sprintsTable)
    .set(parsed.data)
    .where(eq(sprintsTable.id, params.data.sprintId))
    .returning();
  if (!sprint) {
    res.status(404).json({ error: "Sprint not found" });
    return;
  }
  res.json(UpdateSprintResponse.parse(sprint));
});

router.delete("/sprints/:sprintId", async (req, res): Promise<void> => {
  const params = DeleteSprintParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(sprintsTable).where(eq(sprintsTable.id, params.data.sprintId));
  res.sendStatus(204);
});

export default router;
