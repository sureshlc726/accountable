import openapi from "../api/openapi.json";
import { STAGE_STYLES, STATUS_STYLES } from "./stageStyles";

test("every stage the backend has has a style", () => {
  const stages = (openapi as { components: { schemas: { Stage: { enum: string[] } } } }).components.schemas.Stage.enum;
  expect(Object.keys(STAGE_STYLES).sort()).toEqual([...stages].sort());
});

test("stage colors follow spec §2.5", () => {
  expect(STAGE_STYLES.new.color).toBe("#118AB2"); // Cerulean
  expect(STAGE_STYLES.qualified.color).toBe("#FFC145"); // Marigold
  expect(STAGE_STYLES.proposal.color).toBe("#F78C6B"); // Coral
  expect(STAGE_STYLES.negotiation.color).toBe("#073B4C"); // Midnight
  expect(STAGE_STYLES.won.color).toBe("#06D6A0"); // Sea Green
  expect(STAGE_STYLES.lost.color).toBe("#8AA1A8"); // Slate
  expect(STAGE_STYLES.negotiation.header).toBe("#073B4C");
  expect(STAGE_STYLES.negotiation.headerText).toBe("#FFFFFF");
});

test("every contact status has a style", () => {
  expect(Object.keys(STATUS_STYLES)).toEqual(["lead", "qualified", "customer"]);
});
