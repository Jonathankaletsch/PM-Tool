import { pgTable, serial, text, integer, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { projectsTable } from "./projects";

export const epicsTable = pgTable("epics", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  color: text("color"),
  targetStart: date("target_start", { mode: "string" }),
  targetEnd: date("target_end", { mode: "string" }),
  status: text("status", { enum: ["planned", "in_progress", "done"] }).notNull().default("planned"),
});

export const insertEpicSchema = createInsertSchema(epicsTable).omit({ id: true });
export type InsertEpic = z.infer<typeof insertEpicSchema>;
export type Epic = typeof epicsTable.$inferSelect;
