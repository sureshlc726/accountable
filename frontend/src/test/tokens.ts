// Reads tokens.css and the app's source, for the token and contrast tests.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

export const SRC = dirname(import.meta.dirname);
export const TOKENS_FILE = join(SRC, "styles", "tokens.css");

export type Tokens = Map<string, string>;

/** The custom properties declared in the first block whose selector is exactly `selector`. */
function declarationsIn(css: string, selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) return new Map();
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const tokens: Tokens = new Map();
  for (const [, name, value] of withoutComments(body).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens.set(name!, value!.replace(/\s+/g, " ").trim());
  }
  return tokens;
}

export function readTokens(css = readFileSync(TOKENS_FILE, "utf8")): { light: Tokens; dark: Tokens } {
  return { light: declarationsIn(css, ":root"), dark: declarationsIn(css, ':root[data-theme="dark"]') };
}

/** Light values, with the dark block's on top: what the browser sees in dark mode. */
export function darkTokens(): Tokens {
  const { light, dark } = readTokens();
  return new Map([...light, ...dark]);
}

function withoutComments(source: string): string {
  // `//` only starts a comment at the start of a line or after a space, so URLs stay.
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
}

const COLOR_LITERAL = new RegExp(
  [
    String.raw`(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b`,
    String.raw`\b(?:rgba?|hsla?)\(`,
    String.raw`(?<!-)\b(?:white|black)\b(?!-)`,
  ].join("|"),
  "gi",
);

/** Hex, rgb(), rgba(), hsl() and the named colors white and black, outside comments. */
export function findColorLiterals(source: string): string[] {
  return [...withoutComments(source).matchAll(COLOR_LITERAL)].map((match) => match[0]);
}

/** Every `--name` read with var(). */
export function usedVariables(source: string): string[] {
  return [...withoutComments(source).matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]!);
}

function isTest(path: string): boolean {
  return /\.test\.tsx?$/.test(path) || path.startsWith("test/");
}

/** The app's own .ts, .tsx and .css files under src, as paths relative to src, without tests. */
export function appSourceFiles(dir = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return appSourceFiles(path);
    const rel = relative(SRC, path);
    return /\.(tsx?|css)$/.test(entry.name) && !rel.endsWith(".d.ts") && !isTest(rel) ? [rel] : [];
  });
}

export function readSource(rel: string): string {
  return readFileSync(join(SRC, rel), "utf8");
}
