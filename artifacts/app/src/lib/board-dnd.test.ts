import { describe, expect, it } from "vitest";
import { issuePatchFromDrop } from "./board-dnd";

const drop = (
  source: string,
  destination: string | null,
  sourceIndex = 0,
  destinationIndex = 0,
) => ({
  source: { droppableId: source, index: sourceIndex },
  destination: destination ? { droppableId: destination, index: destinationIndex } : null,
  draggableId: "42",
});

describe("issuePatchFromDrop", () => {
  it("returns null for a cancelled or unchanged drop", () => {
    expect(issuePatchFromDrop(drop("To Do::none", null), "none")).toBeNull();
    expect(issuePatchFromDrop(drop("To Do::none", "To Do::none"), "none")).toBeNull();
  });

  it("updates status when moving between status columns", () => {
    expect(issuePatchFromDrop(drop("To Do::none", "In Progress::none"), "none")).toEqual({
      issueId: 42,
      data: { status: "In Progress" },
    });
  });

  it("moves an issue to an assignee lane, including unassigned", () => {
    expect(issuePatchFromDrop(drop("To Do::unassigned", "In Progress::7"), "assignee")).toEqual({
      issueId: 42,
      data: { status: "In Progress", assigneeId: 7 },
    });
    expect(issuePatchFromDrop(drop("In Progress::7", "Done::unassigned"), "assignee")).toEqual({
      issueId: 42,
      data: { status: "Done", assigneeId: null },
    });
  });

  it("moves an issue to an epic lane, including no epic", () => {
    expect(issuePatchFromDrop(drop("To Do::none", "Done::12"), "epic")).toEqual({
      issueId: 42,
      data: { status: "Done", epicId: 12 },
    });
    expect(issuePatchFromDrop(drop("In Progress::12", "Done::none"), "epic")).toEqual({
      issueId: 42,
      data: { status: "Done", epicId: null },
    });
  });
});