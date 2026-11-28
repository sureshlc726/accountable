// Spec §2.5: every color is a token in tokens.css, and light mode keeps its values.
import { appSourceFiles, findColorLiterals, readSource, readTokens, usedVariables } from "../test/tokens";

/** Lowercase, with no spaces around commas and brackets, so `rgba(7, 59, 76, .3)` and
 * `rgba(7,59,76,0.3)` compare equal. */
function canonical(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s*([,()])\s*/g, "$1")
    .replace(/(^|[,( ])\./g, "$10.")
    .replace(/\s+/g, " ")
    .trim();
}

describe("the color literal scanner", () => {
  test("finds hex, rgb(), rgba(), hsl() and named colors", () => {
    const source = `a { color: #fff; background: rgba(7, 59, 76, 0.3); fill: hsl(1, 2%, 3%); stroke: white; }
      const x = "#073B4C"; const y = "black";`;
    expect(findColorLiterals(source)).toEqual(["#fff", "rgba(", "hsl(", "white", "#073B4C", "black"]);
  });

  test("leaves out comments, white-space, element ids and entities", () => {
    const source = `/* was #f6f9f9 */
      // fixes issue #123
      .row { white-space: nowrap; fill: url(#revenueFill); } const s = "&#123;";`;
    expect(findColorLiterals(source)).toEqual([]);
  });
});

test("no color is written down outside tokens.css", () => {
  const found = appSourceFiles()
    .filter((file) => file !== "styles/tokens.css")
    .flatMap((file) => findColorLiterals(readSource(file)).map((literal) => `${file}: ${literal}`));
  expect(found).toEqual([]);
});

test("every var(--…) the app uses is defined in tokens.css", () => {
  const { light } = readTokens();
  // Radix sets its own --radix-* properties on the elements it renders.
  const undefinedVariables = appSourceFiles().flatMap((file) =>
    usedVariables(readSource(file))
      .filter((name) => !light.has(name) && !name.startsWith("--radix-"))
      .map((name) => `${file}: ${name}`),
  );
  expect(undefinedVariables).toEqual([]);
});

test("the dark block only redefines tokens that light mode defines", () => {
  const { light, dark } = readTokens();
  expect(dark.size).toBeGreaterThan(0);
  expect([...dark.keys()].filter((name) => !light.has(name))).toEqual([]);
});

// Spec §2.5, light column: exactly the values light mode had before dark mode.
const LIGHT: Record<string, string> = {
  "--page": "#F0F4F5",
  "--panel": "#FFFFFF",
  "--ink": "#073B4C",
  "--ink-muted": "#4F6A73",
  "--line": "#E3EAEC",
  "--inverse": "#073B4C",
  "--on-inverse": "#FFFFFF",
  "--on-inverse-muted": "#CDD8DB",
  "--on-accent": "#073B4C",
  "--on-deep": "#FFFFFF",
  "--primary": "#06D6A0",
  "--primary-text": "#037A5B",
  "--primary-tint": "rgba(6, 214, 160, 0.16)",
  "--secondary": "#FFC145",
  "--secondary-text": "#8A5C00",
  "--tertiary": "#F78C6B",
  "--tertiary-text": "#B4441F",
  "--info": "#118AB2",
  "--info-text": "#0B6683",
  "--info-deep": "#0E7799",
  "--link": "#0E7799",
  "--alert": "#EF476F",
  "--alert-deep": "#D12A55",
  "--alert-text": "#C21F4B",
  "--alert-tint": "#FDE9EE",
  "--neutral": "#8AA1A8",
  "--hover": "#F6F9F9",
  "--row-hover": "#F8FAFB",
  "--primary-hover": "#05C492",
  "--alert-hover": "#BD244B",
  "--input-line": "#CFDADD",
  "--faint": "rgba(7, 59, 76, 0.04)",
  "--faint-strong": "rgba(7, 59, 76, 0.08)",
  "--today-tint": "rgba(255, 193, 69, 0.3)",
  "--status-lead": "rgba(17, 138, 178, 0.14)",
  "--status-qualified": "rgba(255, 193, 69, 0.24)",
  "--status-customer": "rgba(6, 214, 160, 0.18)",
  "--header-new": "rgba(17, 138, 178, 0.22)",
  "--header-qualified": "rgba(255, 193, 69, 0.22)",
  "--header-proposal": "rgba(247, 140, 107, 0.22)",
  "--header-won": "rgba(6, 214, 160, 0.22)",
  "--header-lost": "rgba(138, 161, 168, 0.28)",
  "--header-muted": "#3D5F69",
  "--header-muted-warm": "#4D6871", // was #4F6A73, 4.42:1 on the Proposal header
  "--count": "rgba(255, 255, 255, 0.7)",
  "--count-inverse": "rgba(255, 255, 255, 0.16)",
  "--skeleton": "#E6ECEE",
  "--overlay": "rgba(7, 59, 76, 0.35)",
  "--drop-line": "rgba(7, 59, 76, 0.3)",
  "--focus": "0 0 0 3px rgba(17, 138, 178, 0.45)",
  "--chart-cursor": "#CCCCCC",
  "--toast-ink": "#171717",
  "--toast-line": "#EDEDED",
  "--shadow": "0 1px 2px rgba(7, 59, 76, 0.05), 0 6px 20px rgba(7, 59, 76, 0.05)",
  "--shadow-card": "0 1px 2px rgba(7, 59, 76, 0.06)",
  "--shadow-late": "0 1px 2px rgba(194, 31, 75, 0.1)",
  "--shadow-raised": "0 12px 26px rgba(7, 59, 76, 0.2)",
  "--shadow-pop": "0 24px 60px rgba(7, 59, 76, 0.25)",
  "--shadow-menu": "0 16px 40px rgba(7, 59, 76, 0.2)",
  "--shadow-tooltip": "0 8px 24px rgba(7, 59, 76, 0.15)",
};

test("light mode keeps the values in spec §2.5", () => {
  const { light } = readTokens();
  const actual = Object.fromEntries(Object.keys(LIGHT).map((name) => [name, canonical(light.get(name) ?? "missing")]));
  const expected = Object.fromEntries(Object.entries(LIGHT).map(([name, value]) => [name, canonical(value)]));
  expect(actual).toEqual(expected);
});

test("each mode tells the browser which it is, for its own controls", () => {
  const css = readSource("styles/tokens.css");
  expect(css).toMatch(/:root \{[^}]*color-scheme: light;/);
  expect(css).toMatch(/:root\[data-theme="dark"\] \{[^}]*color-scheme: dark;/);
});
