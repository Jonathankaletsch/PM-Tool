import { pgTable, serial, text, integer, real, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { projectsTable } from "./projects";
import { epicsTable } from "./epics";
import { usersTable } from "./users";

export const issuesTable = pgTable("issues", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  epicId: integer("epic_id").references(() => epicsTable.id, { onDelete: "set null" }),
  issueKey: text("issue_key").notNull(),
  type: text("type", { enum: ["Task", "Bug", "Story"] }).notNull().default("Task"),
  status: text("status", { enum: ["To Do", "In Progress", "In Review", "Done"] }).notNull().default("To Do"),
  title: text("title").notNull(),
  description: text("description"),
  assigneeId: integer("assignee_id").references(() => usersTable.id, { onDelete: "set null" }),
  reporterId: integer("reporter_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  storyPoints: integer("story_points"),
  estimatedHours: real("estimated_hours"),
  remainingHours: real("remaining_hours"),
  targetStart: date("target_start", { mode: "string" }),
  targetEnd: date("target_end", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertIssueSchema = createInsertSchema(issuesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertIssue = z.infer<typeof insertIssueSchema>;
export type Issue = typeof issuesTable.$inferSelect;
