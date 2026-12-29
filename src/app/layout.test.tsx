import { existsSync } from "node:fs";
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
