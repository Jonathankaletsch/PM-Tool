---
name: Kanban swimlane membership must be ID-based
description: Optimistic board patches set ID fields, so lane filtering must read IDs not relations
---

The board's optimistic drag-drop mutation (`onMutate`) patches the cached issue with the raw
mutation body fields only: `status`, `assigneeId`, `epicId`. It does NOT update the nested
relational objects (`issue.assignee`, `issue.epic`) — those only refresh after the
`onSettled` invalidate/refetch.

**Rule:** swimlane membership (`issueInLane`) and any optimistic filtering must compare the
**ID fields** (`issue.assigneeId`, `issue.epicId`), never the relational objects
(`issue.assignee?.id`). If you read the relation, a cross-lane drag leaves the card in the
old lane (or unassigned) until refetch, breaking the optimistic UX.

**Why:** caught in code review — assignee grouping used `issue.assignee?.id` and went stale;
epic grouping already used `issue.epicId` and worked.
