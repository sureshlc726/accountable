import openapi from "../api/openapi.json";
import { readTokens } from "../test/tokens";
import { STAGE_STYLES, STATUS_STYLES } from "./stageStyles";

test("every stage the backend has has a style", () => {
  const stages = (openapi as { components: { schemas: { Stage: { enum: string[] } } } }).components.schemas.Stage.enum;
  expect(Object.keys(STAGE_STYLES).sort()).toEqual([...stages].sort());
});

test("every stage and status style is made only of tokens defined in tokens.css", () => {
  const { light } = readTokens();
  const values = [
    ...Object.values(STAGE_STYLES).flatMap((style) => Object.values(style)),
    ...Object.values(STATUS_STYLES).flatMap(({ background, color }) => [background, color]),
  ];
  const notTokens = values.filter((value) => {
    const name = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
    return !name || !light.has(name);
  });
  expect(notTokens).toEqual([]);
});

test("stage colors follow spec §2.5", () => {
  expect(STAGE_STYLES.new.color).toBe("var(--info)"); // Cerulean
  expect(STAGE_STYLES.qualified.color).toBe("var(--secondary)"); // Marigold
  expect(STAGE_STYLES.proposal.color).toBe("var(--tertiary)"); // Coral
  expect(STAGE_STYLES.won.color).toBe("var(--primary)"); // Sea Green
  expect(STAGE_STYLES.lost.color).toBe("var(--neutral)"); // Slate
});

test("Negotiation is solid --inverse, so it shows in both modes", () => {
  expect(STAGE_STYLES.negotiation).toEqual({
    color: "var(--inverse)",
    header: "var(--inverse)",
    headerText: "var(--on-inverse)",
    headerMuted: "var(--on-inverse-muted)",
  });
});

test("status pills use each color's text shade on its tint", () => {
  expect(STATUS_STYLES.lead).toMatchObject({ background: "var(--status-lead)", color: "var(--info-text)" });
  expect(STATUS_STYLES.qualified).toMatchObject({
    background: "var(--status-qualified)",
    color: "var(--secondary-text)",
  });
  expect(STATUS_STYLES.customer).toMatchObject({ background: "var(--status-customer)", color: "var(--primary-text)" });
});

test("every contact status has a style", () => {
  expect(Object.keys(STATUS_STYLES)).toEqual(["lead", "qualified", "customer"]);
});
