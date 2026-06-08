import { pgTable, serial, integer, real, text, date, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { issuesTable } from "./issues";
import { usersTable } from "./users";

export const worklogsTable = pgTable("worklogs", {
  id: serial("id").primaryKey(),
  issueId: integer("issue_id").notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  timeSpentHours: real("time_spent_hours").notNull(),
  logDate: date("log_date", { mode: "string" }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertWorklogSchema = createInsertSchema(worklogsTable).omit({ id: true, createdAt: true });
export type InsertWorklog = z.infer<typeof insertWorklogSchema>;
export type Worklog = typeof worklogsTable.$inferSelect;
