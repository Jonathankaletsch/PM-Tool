import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, commentsTable, usersTable } from "@workspace/db";
import {
  ListCommentsParams,
  ListCommentsResponse,
  CreateCommentParams,
  CreateCommentBody,
  DeleteCommentParams,
} from "@workspace/api-zod";
import { serializeDates, nullifyIfEmpty } from "../lib/serialize";

const router: IRouter = Router();

const commentWithUserSelect = {
  id: commentsTable.id,
  issueId: commentsTable.issueId,
  userId: commentsTable.userId,
  content: commentsTable.content,
  createdAt: commentsTable.createdAt,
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

router.get("/issues/:issueId/comments", async (req, res): Promise<void> => {
  const params = ListCommentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const comments = await db
    .select(commentWithUserSelect)
    .from(commentsTable)
    .leftJoin(usersTable, eq(commentsTable.userId, usersTable.id))
    .where(eq(commentsTable.issueId, params.data.issueId))
    .orderBy(commentsTable.createdAt);
  const result = serializeDates(comments.map((c) => ({ ...c, user: nullifyIfEmpty(c.user) })));
  res.json(ListCommentsResponse.parse(result));
});

router.post("/issues/:issueId/comments", async (req, res): Promise<void> => {
  const params = CreateCommentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateCommentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [comment] = await db
    .insert(commentsTable)
    .values({ ...parsed.data, issueId: params.data.issueId })
    .returning();

  const [withUser] = await db
    .select(commentWithUserSelect)
    .from(commentsTable)
    .leftJoin(usersTable, eq(commentsTable.userId, usersTable.id))
    .where(eq(commentsTable.id, comment.id));

  res.status(201).json(serializeDates({ ...withUser, user: nullifyIfEmpty(withUser?.user) }));
});

router.delete("/comments/:commentId", async (req, res): Promise<void> => {
  const params = DeleteCommentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(commentsTable).where(eq(commentsTable.id, params.data.commentId));
  res.sendStatus(204);
});

export default router;
