export type BoardDrop = {
  destination?: { droppableId: string; index: number } | null;
  source: { droppableId: string; index: number };
  draggableId: string;
};

export type BoardDropGroup = "none" | "assignee" | "epic";

/**
 * Translate a board drop into the minimal issue patch.
 * Keeping this pure makes the drag contract easy to test without a browser.
 */
export function issuePatchFromDrop(
  result: BoardDrop,
  groupBy: BoardDropGroup,
): { issueId: number; data: Record<string, unknown> } | null {
  const { destination, source, draggableId } = result;
  if (!destination) return null;
  if (
    destination.droppableId === source.droppableId &&
    destination.index === source.index
  ) {
    return null;
  }

  const [status, destinationLane] = destination.droppableId.split("::");
  const [, sourceLane] = source.droppableId.split("::");
  const data: Record<string, unknown> = { status };

  if (destinationLane !== sourceLane) {
    if (groupBy === "assignee") {
      data.assigneeId =
        destinationLane === "unassigned" ? null : Number(destinationLane);
    } else if (groupBy === "epic") {
      data.epicId = destinationLane === "none" ? null : Number(destinationLane);
    }
  }

  return { issueId: Number(draggableId), data };
}