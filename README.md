# CRANE UI

Interfaz web de CRANE, hecha con Next.js. Necesita el backend
[Crane-Back](https://github.com/ThomasAgu/Crane-Back), que usa el Docker de tu computadora.

## Usar CRANE

El `docker compose` de Crane-Back inicia también esta interfaz. Sigue su README.

## Desarrollo

Requiere Node.js 20 o posterior y el backend en ejecución. Si usaste el Compose completo,
libera el puerto 3000 con `docker compose stop frontend`.

```bash
npm ci
npm run dev
```

Abre http://localhost:3000. Las variables opcionales están en `.env.example`; cópialo como
`.env.local` para cambiarlas.

| Acción | Comando |
|---|---|
| Tests | `npm test` |
| Tests con cobertura | `npm run test:coverage` |
| Lint | `npm run lint` |
| Compilar | `npm run build` |

GitHub Actions ejecuta lo mismo en cada push y PR, y exige 80% de cobertura en las líneas
modificadas. Los mínimos por carpeta están en `vitest.config.mts` y el máximo de avisos de lint en
`package.json`: ajústalos cuando mejoren, no los aflojes.

## Tests E2E

Prueban esta interfaz con el backend real, en un CRANE aparte que corre dentro de un contenedor con su
propio Docker. No usan tus puertos, tus apps ni tu `sql_app.db`. Necesitan Docker y Crane-Back en
`../../crane-rest-api`; para usar otra carpeta, define `CRANE_BACK_DIR`.

| Acción | Comando |
|---|---|
| Levantar, probar y borrar | `npm run e2e` |
| Dejarlo levantado para depurar | `npm run e2e:up` |
| Correr los tests en el que está levantado | `npm run e2e:test -- auth` |
| Borrarlo | `npm run e2e:down` |
| Borrar también las imágenes guardadas | `npm run e2e:clean` |

`e2e:up` copia el código al iniciar, incluso sin commitear: ejecútalo de nuevo si cambias la aplicación.
Los tests se copian en cada `e2e:test`. El reporte, las trazas y los logs quedan en `e2e/results`.

En GitHub Actions corren en cada PR contra `main` de Crane-Back. Los marcados con `@slow` corren todas
las noches y a mano, donde también se puede elegir otra rama del backend.

## Estructura del código

| Carpeta | Contenido |
|---|---|
| `src/app` | Páginas y, en cada `README.md`, los textos que muestra `/docs`. |
| `src/components/<área>` | Componentes de cada área: `apps`, `auth`, `groups`, `laboratory`, `store` y `users`. |
| `src/components/layout` | Menú, notificaciones, permisos y aviso de conexión. |
| `src/components/ui` | Piezas genéricas que usan varias áreas. |
| `src/hooks` | Estado y llamadas a la API de cada pantalla. |
| `src/context` | Proveedores de datos compartidos: permisos, notificaciones y consultas. |
| `src/lib` | Código sin React: API, DTO, validadores, sesión y editor del laboratorio. |
| `src/assets` | Imágenes que importan los componentes. |

Los imports entre carpetas usan `@/`; dentro de la misma carpeta, `./`. `src/app/pages.test.tsx` abre
todas las páginas con la API simulada: agrega ahí cada página nueva.

## Vercel

La versión publicada llama a `http://localhost:8000`, es decir, al backend de quien la visita.
Si no está en ejecución, muestra cómo iniciarlo.

## Streams en tiempo real (SSE)

El cliente conserva las consultas HTTP existentes para cargar notificaciones, historial de alertas, estadísticas iniciales y logs iniciales. Las conexiones en vivo usan `fetch` con `Authorization: Bearer <JWT>` y la API base configurada en `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:8000/api/v1`):

- `GET /notifications/stream?after_id=<id>`: conecta al abrir el menú de notificaciones y reanuda desde el ID más alto cargado por HTTP.
- `GET /reports/{app_id}/alerts/stream?after_id=<id>`: conecta al abrir la vista de estadísticas, después de cargar el historial HTTP.
- `GET /apps/{app_id}/stats/stream?interval_seconds=5`: actualiza las estadísticas cuando está seleccionada la vista en tiempo real.
- `GET /apps/{app_id}/logs/stream?interval_seconds=2`: agrega logs nuevos mientras la pestaña Logs está abierta. La vista conserva como máximo 1.000 líneas en memoria.

Las conexiones se cancelan al cerrar la vista correspondiente, cambiar de aplicación o cambiar la sesión. Los streams se reconectan con backoff exponencial; los eventos de servidor `error` se registran aparte de los errores de conexión.

Para validar localmente, inicia el backend compatible y el cliente (`npm run dev`), inicia sesión y abre el menú de notificaciones o las pestañas **Stats** y **Logs** de una aplicación activa. Las solicitudes se pueden inspeccionar en las herramientas de red del navegador; cada stream debe aparecer como una petición GET con `Accept: text/event-stream` y un encabezado `Authorization`, nunca con el token en la URL. Ejecuta las pruebas del parser y reconexión con `npm test`; `npm run lint` y `npm run build` verifican el resto del cliente.
