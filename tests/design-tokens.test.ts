import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

/** Values of one block, for one theme. */
function tokens(selector: string, theme: 0 | 1): Record<string, string> {
  const block = css.slice(css.indexOf(`\n${selector} {`)).split("\n}")[0];
  const found = [...block.matchAll(/--([\w-]+):\s*(?:light-dark\((#\w{6}), (#\w{6})\)|(#\w{6}));/g)];
  return Object.fromEntries(found.map(([, name, light, dark, both]) => [name, both ?? [light, dark][theme]]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const SURFACES = ["canvas", "background", "card", "popover", "muted", "secondary"];
/** Text on surface, at least 4.5:1. */
const TEXT: [text: string, surfaces: string[]][] = [
  ["foreground", [...SURFACES, "accent"]],
  ["muted-foreground", SURFACES],
  ["accent-foreground", ["accent"]],
  ["primary", ["background", "card", "muted"]],
  ["primary-foreground", ["primary", "primary-hover"]],
  ["destructive-foreground", ["destructive"]],
  ...["destructive", "warning", "info", "success", "ai"].map((status): [string, string[]] => [
    status,
    ["card", "background", `${status}-surface`],
  ]),
  ["warning", ["solar-surface"]],
  ["brand-deep-foreground", ["brand-deep"]],
  ["brand-deep-muted", ["brand-deep"]],
];
/** Controls and marks that carry meaning, at least 3:1. */
const MARKS: [mark: string, surfaces: string[]][] = [
  ["input", ["card", "background"]],
  ["ring", ["card", "background"]],
  ["chart-1", ["card"]],
  ["chart-2", ["card"]],
  ["chart-3", ["card"]],
];

function failures(values: Record<string, string>, pairs: [string, string[]][], minimum: number): string[] {
  return pairs.flatMap(([front, surfaces]) =>
    surfaces
      .map((surface) => ({ surface, ratio: contrast(values[front], values[surface]) }))
      .filter(({ ratio }) => !(ratio >= minimum))
      .map(({ surface, ratio }) => `${front} on ${surface}: ${ratio.toFixed(2)}`),
  );
}

describe.each([
  ["light", 0],
  ["dark", 1],
] as const)("%s theme", (_, theme) => {
  const values = tokens(":root", theme);
  it("keeps text readable on every surface it stands on", () => {
    expect(failures(values, TEXT, 4.5)).toEqual([]);
  });
  it("keeps controls and chart marks visible", () => {
    expect(failures(values, MARKS, 3)).toEqual([]);
  });
});

it("keeps the navigation rail readable", () => {
  const rail = tokens(".theme-deep", 0);
  const pairs: [string, string[]][] = [
    ["foreground", ["background", "card", "secondary"]],
    ["muted-foreground", ["background", "card", "secondary"]],
    ["primary-foreground", ["primary"]],
  ];
  expect(failures(rail, pairs, 4.5)).toEqual([]);
});
