import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import RootLayout, { metadata } from "./layout";

type FontOptions = { src: string | { path: string }[]; variable: string };
const fonts = vi.hoisted(() => [] as FontOptions[]);
vi.mock("next/font/local", () => ({
  default: (options: FontOptions) => {
    fonts.push(options);
    return { variable: options.variable };
  },
}));

it("usa tipografías guardadas en el repositorio y muestra la página", () => {
  const html = renderToStaticMarkup(<RootLayout><p>contenido</p></RootLayout>);
  expect(html).toContain("contenido");
  expect(metadata.title).toBe("CRANE");
  expect(fonts).toHaveLength(3);
  for (const { src, variable } of fonts) {
    expect(html).toContain(variable);
    const files = typeof src === "string" ? [src] : src.map((file) => file.path);
    files.forEach((file) => expect(existsSync(path.join("src/app", file)), file).toBe(true));
  }
});

it("no usa variables de CSS sin definir", () => {
  const read = (file: string) => readFileSync(path.join("src", file), "utf8");
  const defined = (css: string) => [...css.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name);
  const shared = new Set([...defined(read("globals.css")), ...fonts.map(({ variable }) => variable)]);
  for (const file of readdirSync("src", { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".css"))) {
    const css = read(file);
    const known = new Set([...shared, ...defined(css)]);
    const missing = [...css.matchAll(/var\((--[\w-]+)\)/g)].map(([, name]) => name).filter((name) => !known.has(name));
    expect(missing, file).toEqual([]);
  }
});
