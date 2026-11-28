// Spec §2.5 and R-Q-3: text reaches WCAG AA (4.5:1) in both modes, worked out from tokens.css.
import { darkTokens, readTokens, type Tokens } from "../test/tokens";

type Rgba = { r: number; g: number; b: number; a: number };

function parseColor(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value)?.[1];
  if (hex) {
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return { r: r!, g: g!, b: b!, a: 1 };
  }
  const rgba = /^rgba\(([^)]+)\)$/.exec(value)?.[1];
  if (rgba) {
    const [r, g, b, a] = rgba.split(",").map(Number);
    return { r: r!, g: g!, b: b!, a: a! };
  }
  throw new Error(`Not a color: ${value}`);
}

/** The color the eye sees: each layer painted over the ones before it. */
function paint(layers: string[], tokens: Tokens): Rgba {
  return layers
    .map((name) => parseColor(tokens.get(name) ?? `missing ${name}`))
    .reduce((under, over) => ({
      r: over.r * over.a + under.r * (1 - over.a),
      g: over.g * over.a + under.g * (1 - over.a),
      b: over.b * over.a + under.b * (1 - over.a),
      a: 1,
    }));
}

function luminance({ r, g, b }: Rgba): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrast(text: Rgba, background: Rgba): number {
  const [light, dark] = [luminance(text), luminance(background)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

/** A text token, and the layers under it from the bottom up. */
type Pair = { text: string; on: string[] };

const TEXT = [
  "--ink",
  "--ink-muted",
  "--primary-text",
  "--secondary-text",
  "--tertiary-text",
  "--info-text",
  "--link",
  "--alert-text",
];
const TINTED_HEADERS = ["new", "qualified", "proposal", "won", "lost"];
const WARM_HEADERS = ["qualified", "proposal"];

const PAIRS: Pair[] = [
  ...TEXT.map((text) => ({ text, on: ["--panel"] })),
  ...["--ink", "--ink-muted"].map((text) => ({ text, on: ["--page"] })),
  // A late card, and the Late count above the board.
  ...["--alert-text", "--ink", "--ink-muted"].map((text) => ({ text, on: ["--alert-tint"] })),
  // Board column headers sit on the page, and their count pill on the header.
  ...TINTED_HEADERS.flatMap((stage) => [
    { text: "--ink", on: ["--page", `--header-${stage}`] },
    { text: "--ink", on: ["--page", `--header-${stage}`, "--count"] },
    {
      text: WARM_HEADERS.includes(stage) ? "--header-muted-warm" : "--header-muted",
      on: ["--page", `--header-${stage}`],
    },
  ]),
  { text: "--toast-ink", on: ["--panel"] },
  { text: "--on-inverse", on: ["--inverse"] },
  { text: "--on-inverse", on: ["--inverse", "--count-inverse"] },
  { text: "--on-inverse-muted", on: ["--inverse"] },
  { text: "--on-deep", on: ["--alert-deep"] },
  { text: "--on-deep", on: ["--alert-hover"] },
  { text: "--on-deep", on: ["--info-deep"] },
  { text: "--on-accent", on: ["--primary"] },
  { text: "--on-accent", on: ["--primary-hover"] },
  { text: "--on-accent", on: ["--secondary"] },
  { text: "--on-accent", on: ["--tertiary"] },
  // Pills.
  { text: "--info-text", on: ["--panel", "--status-lead"] },
  { text: "--secondary-text", on: ["--panel", "--status-qualified"] },
  { text: "--primary-text", on: ["--panel", "--status-customer"] },
  { text: "--secondary-text", on: ["--panel", "--today-tint"] },
  { text: "--primary-text", on: ["--panel", "--primary-tint"] },
];

function tooFaint(tokens: Tokens): string[] {
  return PAIRS.flatMap(({ text, on }) => {
    const ratio = contrast(paint([text], tokens), paint(on, tokens));
    return ratio < 4.5 ? [`${text} on ${on.join(" + ")}: ${ratio.toFixed(2)}:1`] : [];
  });
}

test("in light mode, every text and background pair reaches 4.5:1", () => {
  expect(tooFaint(readTokens().light)).toEqual([]);
});

test("in dark mode, every text and background pair reaches 4.5:1", () => {
  expect(readTokens().dark.size).toBeGreaterThan(0);
  expect(tooFaint(darkTokens())).toEqual([]);
});

test("in dark mode, text colors also reach 4.5:1 on the page", () => {
  const tokens = darkTokens();
  const faint = TEXT.filter((text) => contrast(paint([text], tokens), paint(["--page"], tokens)) < 4.5);
  expect(faint).toEqual([]);
});

test("the contrast sum is worked out as WCAG defines it", () => {
  const tokens: Tokens = new Map([
    ["--black", "#000000"],
    ["--white", "#ffffff"],
    ["--half", "rgba(255, 255, 255, 0.5)"],
  ]);
  expect(contrast(paint(["--black"], tokens), paint(["--white"], tokens))).toBeCloseTo(21);
  expect(paint(["--black", "--half"], tokens)).toEqual({ r: 127.5, g: 127.5, b: 127.5, a: 1 });
});
