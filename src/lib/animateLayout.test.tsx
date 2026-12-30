import { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { animateLayout } from "./animateLayout";

let remove: () => void;
function List() {
  const [items, setItems] = useState(["a", "b"]);
  remove = () => setItems(["b"]);
  return items.map((item) => <p key={item} data-transition={`item-${item}`}>{item}</p>);
}

function stubTransitions(reducedMotion: boolean) {
  let finish = () => {};
  const names: string[][] = [];
  const readNames = () => names.push([...document.querySelectorAll("p")].map((item) => item.style.viewTransitionName));
  const start = vi.fn((callback: () => Promise<void>) => {
    readNames();
    return {
      ready: Promise.reject(new Error("omitida")),
      updateCallbackDone: callback().then(() => { readNames(); }),
      finished: new Promise<void>((resolve) => { finish = resolve; }),
    };
  });
  vi.stubGlobal("matchMedia", () => ({ matches: reducedMotion }));
  Object.assign(document, { startViewTransition: start });
  return { start, names, finish: () => finish() };
}

afterEach(() => { delete (document as Partial<Document>).startViewTransition; });

it("nombra los elementos solo mientras dura la animación", async () => {
  const { names, finish } = stubTransitions(false);
  render(<List />);
  await act(() => animateLayout(remove));
  expect(names).toEqual([["item-a", "item-b"], ["item-b"]]);
  expect(screen.queryByText("a")).not.toBeInTheDocument();
  finish();
  await waitFor(() => expect(screen.getByText("b").style.viewTransitionName).toBe(""));
});

it.each([["no la soporta el navegador", false], ["se prefiere menos movimiento", true]])("cambia sin animar si %s", async (_name, reduced) => {
  const { start } = stubTransitions(reduced);
  if (!reduced) delete (document as Partial<Document>).startViewTransition;
  render(<List />);
  await act(() => animateLayout(remove));
  expect(screen.queryByText("a")).not.toBeInTheDocument();
  expect(start).not.toHaveBeenCalled();
});
