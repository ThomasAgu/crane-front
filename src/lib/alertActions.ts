import type { ActionDto } from "@/lib/dto/ActionDto";

/** Nombre para mostrar de una acción. Si la API no la conoce, queda su nombre interno. */
export const actionLabel = (actions: ActionDto[], name?: string | null) =>
  name ? actions.find((action) => action.name === name)?.description ?? name : "Ninguna";
