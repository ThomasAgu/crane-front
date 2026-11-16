This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Streams en tiempo real (SSE)

El cliente conserva las consultas HTTP existentes para cargar notificaciones, historial de alertas, estadísticas iniciales y logs iniciales. Las conexiones en vivo usan `fetch` con `Authorization: Bearer <JWT>` y la API base configurada en `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:8000/api/v1`):

- `GET /notifications/stream?after_id=<id>`: conecta al abrir el menú de notificaciones y reanuda desde el ID más alto cargado por HTTP.
- `GET /reports/{app_id}/alerts/stream?after_id=<id>`: conecta al abrir la vista de estadísticas, después de cargar el historial HTTP.
- `GET /apps/{app_id}/stats/stream?interval_seconds=5`: actualiza las estadísticas cuando está seleccionada la vista en tiempo real.
- `GET /apps/{app_id}/logs/stream?interval_seconds=2`: agrega logs nuevos mientras la pestaña Logs está abierta. La vista conserva como máximo 1.000 líneas en memoria.

Las conexiones se cancelan al cerrar la vista correspondiente, cambiar de aplicación o cambiar la sesión. Los streams se reconectan con backoff exponencial; los eventos de servidor `error` se registran aparte de los errores de conexión.

Para validar localmente, inicia el backend compatible y el cliente (`npm run dev`), inicia sesión y abre el menú de notificaciones o las pestañas **Stats** y **Logs** de una aplicación activa. Las solicitudes se pueden inspeccionar en las herramientas de red del navegador; cada stream debe aparecer como una petición GET con `Accept: text/event-stream` y un encabezado `Authorization`, nunca con el token en la URL. Ejecuta las pruebas del parser y reconexión con `npm test`; `npm run lint` y `npm run build` verifican el resto del cliente.
