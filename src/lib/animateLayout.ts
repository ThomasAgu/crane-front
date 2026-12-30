import { flushSync } from "react-dom";

const ITEMS = "[data-transition]";

const setNames = (getName: (item: HTMLElement) => string) =>
  document.querySelectorAll<HTMLElement>(ITEMS).forEach((item) => { item.style.viewTransitionName = getName(item); });

/**
 * Aplica un cambio de estado y anima los elementos con `data-transition` que se mueven, entran o salen.
 * Si el navegador no puede, o el usuario prefiere menos movimiento, el cambio se ve de una.
 */
export async function animateLayout(update: () => void): Promise<void> {
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }

  // Los nombres van solo durante la animación: si quedaran, los menús se verían detrás de otras tarjetas.
  const nameItems = () => setNames((item) => item.dataset.transition ?? "none");
  nameItems();
  const transition = document.startViewTransition(async () => {
    flushSync(update);
    await new Promise((resolve) => setTimeout(resolve)); // React Query avisa en la vuelta siguiente.
    nameItems();
  });
  transition.ready.catch(() => {}); // Se rechaza si otra animación la reemplaza; el cambio igual se aplica.
  void transition.finished.finally(() => setNames(() => ""));
  await transition.updateCallbackDone;
}
