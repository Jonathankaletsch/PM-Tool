import { pgTable, integer, primaryKey } from "drizzle-orm/pg-core";
import { issuesTable } from "./issues";
import { sprintsTable } from "./sprints";

export const issueSprintMappingTable = pgTable(
  "issue_sprint_mapping",
  {
    issueId: integer("issue_id").notNull().references(() => issuesTable.id, { onDelete: "cascade" }),
    sprintId: integer("sprint_id").notNull().references(() => sprintsTable.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.issueId, table.sprintId] })]
);

export type IssueSprintMapping = typeof issueSprintMappingTable.$inferSelect;
